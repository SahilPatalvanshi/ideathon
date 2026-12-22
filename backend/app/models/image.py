from datetime import datetime
from typing import Literal

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, LargeBinary, String, func
from sqlalchemy.orm import Mapped, deferred, mapped_column

from app.db import Base

ImageKind = Literal["shop_logo", "shop_cover", "offer"]


class StoredImage(Base):
    """A photo a shopkeeper uploaded (shop photo, shop cover, offer image), kept in Postgres itself.

    The bytes are a re-encoded JPEG with no metadata (see app/images.py). The row is served at
    /api/images/<id>.jpg, the URL saved in shops.logo_url / shops.cover_url / offers.image_url.
    """

    __tablename__ = "images"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # uuid4 hex, never reused
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[ImageKind] = mapped_column(Enum("shop_logo", "shop_cover", "offer", name="image_kind"))
    content_type: Mapped[str] = mapped_column(String(40), default="image/jpeg")
    size_bytes: Mapped[int] = mapped_column(Integer)
    # Loaded only when the photo itself is served, not when the row is looked up.
    data: Mapped[bytes] = deferred(mapped_column(LargeBinary))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
