"""The admin's choice of AI services for the customers' chat assistant (spec 014, FR-010 to FR-013)."""

from datetime import UTC, datetime

from fastapi import APIRouter
from pydantic import BaseModel, Field, field_validator, model_validator

from app.api.deps import AdminUser, DbSession
from app.chat import llm
from app.core.config import get_settings
from app.models import AiSettings, User

router = APIRouter(prefix="/admin/ai-settings", tags=["admin"])


class AiProviderIn(BaseModel):
    provider: llm.Provider
    enabled: bool
    models: list[str] = Field(min_length=1, max_length=llm.MAX_MODELS)

    @field_validator("models")
    @classmethod
    def _model_names(cls, value: list[str]) -> list[str]:
        names = [n.strip() for n in value]
        bad = [n for n in names if not llm.MODEL_NAME.fullmatch(n)]
        if bad:
            raise ValueError(f"Model names may only use letters, digits and . : / _ - ({bad[0][:40]!r})")
        if len(set(names)) != len(names):
            raise ValueError("A model is listed twice")
        return names


class AiSettingsIn(BaseModel):
    """Every service once, in the order to try: the first one that is on answers, the rest are the fallback."""

    providers: list[AiProviderIn]

    @model_validator(mode="after")
    def _complete(self) -> "AiSettingsIn":
        if sorted(p.provider for p in self.providers) != sorted(llm.PROVIDERS):
            raise ValueError("List Groq, Gemini and Ollama once each")
        if not any(p.enabled for p in self.providers):
            raise ValueError("Keep at least one service on")
        return self


class AiProviderOut(AiProviderIn):
    models: list[str]  # may be empty when .env lists none
    label: str
    ready: bool  # its key or address is in .env
    default_models: list[str]
    address: str | None = None  # Ollama only; read-only, from .env


class AiSettingsOut(BaseModel):
    providers: list[AiProviderOut]
    customised: bool  # False: the order from .env, no admin has saved one yet
    updated_at: datetime | None = None
    updated_by: str | None = None


def _out(db: DbSession, row: AiSettings | None) -> AiSettingsOut:
    defaults = {p["provider"]: p["models"] for p in llm.default_plan()}
    steps = list(row.providers) if row is not None else llm.default_plan()
    settings = get_settings()
    by = db.get(User, row.updated_by_id) if row is not None and row.updated_by_id else None
    return AiSettingsOut(
        providers=[
            AiProviderOut(
                **s,
                label=llm.LABELS[s["provider"]],
                ready=llm.connection(s["provider"], settings) is not None,
                default_models=defaults[s["provider"]],
                address=(settings.ollama_url.strip() or None) if s["provider"] == "ollama" else None,
            )
            for s in steps
        ],
        customised=row is not None,
        updated_at=row.updated_at if row is not None else None,
        updated_by=by.full_name if by is not None else None,
    )


@router.get("", response_model=AiSettingsOut)
def read_ai_settings(_: AdminUser, db: DbSession) -> AiSettingsOut:
    return _out(db, llm.saved_plan(db))


@router.put("", response_model=AiSettingsOut)
def save_ai_settings(data: AiSettingsIn, admin: AdminUser, db: DbSession) -> AiSettingsOut:
    """Used from the next question on; every model gets a fresh try."""
    row = llm.saved_plan(db) or AiSettings(id=1)
    row.providers = [p.model_dump() for p in data.providers]
    row.updated_by_id = admin.id
    row.updated_at = datetime.now(UTC)
    db.add(row)
    db.commit()
    db.refresh(row)
    llm.forget_pauses()
    return _out(db, row)
