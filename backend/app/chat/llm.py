"""One call to an AI model. Groq, Gemini and Ollama all speak the OpenAI chat format, tool calls included.

Which services are used, in which order and with which models is the admin's choice (`ai_settings`);
until an admin saves one, the order comes from `.env`. A model that is out of quota or down is skipped
for a while, so customers don't wait for it again.
"""

import json
import logging
import re
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Literal, TypedDict
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.models import AiSettings

log = logging.getLogger("uvicorn.error")

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
USER_AGENT = "aaspass/0.1"  # Groq turns away urllib's default one
MAX_ANSWER_TOKENS = 1200
MAX_PAUSE_S = 900
CLOUD_TIMEOUT_S = 25
OLLAMA_TIMEOUT_S = 60  # runs on our own machine, often without a graphics card

Provider = Literal["groq", "gemini", "ollama"]
PROVIDERS: tuple[Provider, ...] = ("groq", "gemini", "ollama")
LABELS: dict[Provider, str] = {"groq": "Groq", "gemini": "Google Gemini", "ollama": "Ollama (our server)"}
MAX_MODELS = 5
MODEL_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$")


class ModelError(Exception):
    """This model gave no usable answer; try the next one."""


class Step(TypedDict):
    """One service in the order of `ai_settings.providers`."""

    provider: Provider
    enabled: bool
    models: list[str]


@dataclass(frozen=True)
class Model:
    name: str
    url: str
    key: str = field(repr=False)
    provider: str = ""
    timeout: float = CLOUD_TIMEOUT_S

    @property
    def pause_key(self) -> str:
        return f"{self.provider}:{self.name}"


_pauses: dict[str, float] = {}  # Model.pause_key -> time.monotonic() until which it is skipped
_lock = threading.Lock()


def _names(value: str) -> list[str]:
    return [n.strip() for n in value.split(",") if n.strip()][:MAX_MODELS]


def default_plan(s: Settings | None = None) -> list[Step]:
    """The order before an admin saves one: Groq, then Gemini. Ollama is ready but off until an admin turns it on."""
    s = s or get_settings()
    return [
        {"provider": "groq", "enabled": True, "models": _names(s.groq_models)},
        {"provider": "gemini", "enabled": True, "models": _names(s.gemini_models)},
        {"provider": "ollama", "enabled": False, "models": _names(s.ollama_chat_models)},
    ]


def saved_plan(db: Session) -> AiSettings | None:
    return db.scalar(select(AiSettings).where(AiSettings.id == 1))


def plan(db: Session | None) -> list[Step]:
    row = saved_plan(db) if db is not None else None
    return list(row.providers) if row is not None else default_plan()


def ollama_chat_url(s: Settings) -> str:
    return s.ollama_url.rstrip("/") + "/v1/chat/completions" if s.ollama_url.strip() else ""


def connection(provider: str, s: Settings | None = None) -> tuple[str, str] | None:
    """(url, key) for a service, or None when `.env` lacks what it needs."""
    s = s or get_settings()
    if provider == "groq":
        return (GROQ_URL, s.grok_api_key) if s.grok_api_key else None
    if provider == "gemini":
        return (GEMINI_URL, s.gemini_api_key) if s.gemini_api_key else None
    if provider == "ollama":
        url = ollama_chat_url(s)
        return (url, "") if url else None
    return None


def models(db: Session | None = None) -> list[Model]:
    """Every model of a service that is on and set up, in the order to try. Empty when there is none."""
    s = get_settings()
    found: list[Model] = []
    for step in plan(db):
        conn = connection(step["provider"], s) if step["enabled"] else None
        if conn is None:
            continue
        timeout = OLLAMA_TIMEOUT_S if step["provider"] == "ollama" else CLOUD_TIMEOUT_S
        found += [Model(n, conn[0], conn[1], step["provider"], timeout) for n in step["models"]]
    return found


def ready_models(db: Session | None = None) -> list[Model]:
    now = time.monotonic()
    with _lock:
        return [m for m in models(db) if _pauses.get(m.pause_key, 0) <= now]


def _pause(model: Model, seconds: float) -> None:
    with _lock:
        _pauses[model.pause_key] = time.monotonic() + min(max(seconds, 1), MAX_PAUSE_S)


def _retry_after(exc: HTTPError) -> float:
    try:
        return float(exc.headers.get("retry-after") or 60)
    except ValueError:
        return 60


def _error_code(exc: HTTPError) -> str:
    try:
        return str(json.load(exc)["error"]["code"])[:40]
    except (ValueError, KeyError, TypeError, OSError):
        return ""


def complete(model: Model, messages: list[dict[str, Any]], tools: list[dict[str, Any]] | None, timeout: float) -> dict:
    """The model's next message: text, tool calls or both. Raises ModelError on any failure."""
    body: dict[str, Any] = {
        "model": model.name,
        "messages": messages,
        "max_tokens": MAX_ANSWER_TOKENS,
        "temperature": 0.2,
    }
    if model.provider != "ollama":  # small local models may not think, and refuse the setting
        body["reasoning_effort"] = "low"
    if tools:
        body["tools"] = tools
    headers = {"Content-Type": "application/json", "User-Agent": USER_AGENT}
    if model.key:
        headers["Authorization"] = f"Bearer {model.key}"
    request = Request(model.url, data=json.dumps(body, ensure_ascii=False).encode("utf-8"), headers=headers, method="POST")
    try:
        with urlopen(request, timeout=timeout) as res:  # noqa: S310 (addresses come from .env, never from a request)
            message = json.load(res)["choices"][0]["message"]
    except HTTPError as exc:
        # 400 is this one question (e.g. a badly formed tool call); the rest concern the model itself.
        if exc.code == 429:
            _pause(model, _retry_after(exc))
        elif exc.code in (401, 403, 404):
            _pause(model, MAX_PAUSE_S)
        elif exc.code >= 500:
            _pause(model, 30)
        # Only the status and the service's error code: the full answer could repeat what the customer wrote.
        log.warning("Chat model %s answered %s %s", model.pause_key, exc.code, _error_code(exc))
        raise ModelError(str(exc.code)) from exc
    except (URLError, TimeoutError, OSError) as exc:
        _pause(model, 30)
        log.warning("Chat model %s is not reachable: %s", model.pause_key, type(exc).__name__)
        raise ModelError("unreachable") from exc
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise ModelError("broken answer") from exc
    if not isinstance(message, dict):
        raise ModelError("broken answer")
    return message


def forget_pauses() -> None:
    """After the admin changes the settings (say, pulled a missing Ollama model), every model gets a new try."""
    with _lock:
        _pauses.clear()
