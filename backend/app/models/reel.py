"""Reels (spec 012): a shop's short video, its products, likes, views, comments and reports."""

from datetime import datetime
from typing import Literal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models.shop import CatalogItem, Offer, Shop

ReelStatus = Literal["processing", "live", "failed", "hidden"]
ReportReason = Literal["spam", "wrong_offer", "inappropriate", "fake_shop", "other"]
ReportStatus = Literal["open", "dismissed", "resolved"]

REEL_STATUSES = ("processing", "live", "failed", "hidden")
REPORT_REASONS = ("spam", "wrong_offer", "inappropriate", "fake_shop", "other")
REPORT_STATUSES = ("open", "dismissed", "resolved")


class Reel(Base):
    __tablename__ = "reels"
    __table_args__ = (
        CheckConstraint(
            "views >= 0 AND likes >= 0 AND comments_count >= 0 AND shares >= 0", name="counts_not_negative"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    offer_id: Mapped[int | None] = mapped_column(ForeignKey("offers.id", ondelete="SET NULL"))
    status: Mapped[ReelStatus] = mapped_column(
        Enum(*REEL_STATUSES, name="reel_status"), default="processing", server_default="processing", index=True
    )
    # File names inside MEDIA_DIR/reels (random, never user input). Empty while processing.
    video_file: Mapped[str | None] = mapped_column(String(80))
    thumbnail_file: Mapped[str | None] = mapped_column(String(80))
    duration_seconds: Mapped[float | None] = mapped_column(Numeric(5, 1, asdecimal=False))
    caption: Mapped[str | None] = mapped_column(String(300))
    error: Mapped[str | None] = mapped_column(String(200))
    views: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    likes: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    comments_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    shares: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    hidden_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    hidden_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    shop: Mapped[Shop] = relationship(back_populates="reels")
    offer: Mapped[Offer | None] = relationship()
    product_links: Mapped[list["ReelProduct"]] = relationship(
        back_populates="reel", cascade="all, delete-orphan", order_by="ReelProduct.position"
    )


class ReelProduct(Base):
    """A catalog item of the same shop shown on a reel (at most 5 per reel)."""

    __tablename__ = "reel_products"

    reel_id: Mapped[int] = mapped_column(ForeignKey("reels.id", ondelete="CASCADE"), primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("catalog_items.id", ondelete="CASCADE"), primary_key=True)
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    reel: Mapped[Reel] = relationship(back_populates="product_links")
    item: Mapped[CatalogItem] = relationship()


class ReelLike(Base):
    __tablename__ = "reel_likes"

    reel_id: Mapped[int] = mapped_column(ForeignKey("reels.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReelView(Base):
    """One customer having watched one reel: views are unique per customer."""

    __tablename__ = "reel_views"

    reel_id: Mapped[int] = mapped_column(ForeignKey("reels.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReelComment(Base):
    """A customer's comment, or the shop's reply to one (one level of replies only)."""

    __tablename__ = "reel_comments"

    id: Mapped[int] = mapped_column(primary_key=True)
    reel_id: Mapped[int] = mapped_column(ForeignKey("reels.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("reel_comments.id", ondelete="CASCADE"), index=True)
    body: Mapped[str] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship()  # noqa: F821


class ReelReport(Base):
    __tablename__ = "reel_reports"
    __table_args__ = (UniqueConstraint("reel_id", "user_id", name="uq_reel_report_user"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    reel_id: Mapped[int] = mapped_column(ForeignKey("reels.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    reason: Mapped[ReportReason] = mapped_column(Enum(*REPORT_REASONS, name="report_reason"))
    note: Mapped[str | None] = mapped_column(String(300))
    status: Mapped[ReportStatus] = mapped_column(
        Enum(*REPORT_STATUSES, name="report_status"), default="open", server_default="open", index=True
    )
    reviewed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship(foreign_keys=[user_id])  # noqa: F821
