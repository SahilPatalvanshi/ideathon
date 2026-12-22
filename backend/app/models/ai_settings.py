from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class AiSettings(Base):
    """The admin's choice of AI services for the chat assistant (spec 014). One row, id 1.

    `providers` is the order to try: [{"provider": "groq", "enabled": true, "models": ["..."]}, ...].
    Keys and addresses are not here; they stay in `.env`.
    """

    __tablename__ = "ai_settings"
    __table_args__ = (CheckConstraint("id = 1", name="ai_settings_single_row"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    providers: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    updated_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
