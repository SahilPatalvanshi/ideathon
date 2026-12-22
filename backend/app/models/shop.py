from datetime import date, datetime
from typing import Any, Literal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    event,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.catalog.tags import build_search_text
from app.db import Base
from app.offers.types import OfferType

OfferStatus = Literal["scheduled", "live", "ended"]
CategoryKind = Literal["product", "service"]
PriceType = Literal["fixed", "from", "on_request"]


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    icon: Mapped[str] = mapped_column(String(40), default="store")  # lucide icon name
    # Products (food, fashion) or services (salon, garage, fitness); see app/catalog/categories.py.
    kind: Mapped[CategoryKind] = mapped_column(
        Enum("product", "service", name="category_kind"), default="product", server_default="product"
    )
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    shops: Mapped[list["Shop"]] = relationship(back_populates="category")


class Shop(Base):
    __tablename__ = "shops"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id", ondelete="SET NULL"), index=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    description: Mapped[str | None] = mapped_column(Text)
    opening_hours: Mapped[str | None] = mapped_column(String(120))
    address: Mapped[str] = mapped_column(String(255))
    area: Mapped[str | None] = mapped_column(String(120), index=True)
    latitude: Mapped[float | None] = mapped_column(Numeric(9, 6, asdecimal=False))
    longitude: Mapped[float | None] = mapped_column(Numeric(9, 6, asdecimal=False))
    phone: Mapped[str | None] = mapped_column(String(20))
    instagram_handle: Mapped[str | None] = mapped_column(String(60))
    google_maps_url: Mapped[str | None] = mapped_column(String(500))
    logo_url: Mapped[str | None] = mapped_column(String(500))
    cover_url: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner: Mapped["User"] = relationship(back_populates="shop")  # noqa: F821
    category: Mapped[Category | None] = relationship(back_populates="shops")
    offers: Mapped[list["Offer"]] = relationship(back_populates="shop", cascade="all, delete-orphan")
    reels: Mapped[list["Reel"]] = relationship(back_populates="shop", cascade="all, delete-orphan")
    catalog_items: Mapped[list["CatalogItem"]] = relationship(
        back_populates="shop", cascade="all, delete-orphan", order_by="CatalogItem.position"
    )


class Offer(Base):
    __tablename__ = "offers"
    __table_args__ = (
        CheckConstraint("end_date >= start_date", name="valid_dates"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text)
    offer_type: Mapped[OfferType] = mapped_column(
        Enum(OfferType, name="offer_type", values_callable=lambda e: [m.value for m in e]),
        index=True,
    )
    # Type-specific fields, validated by the registry in app/offers/types.py.
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, server_default="{}")
    terms: Mapped[str | None] = mapped_column(Text)
    badge_text: Mapped[str | None] = mapped_column(String(24))  # only for the "custom" type
    image_url: Mapped[str | None] = mapped_column(String(500))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    shop: Mapped[Shop] = relationship(back_populates="offers")

    def is_active_on(self, day: date) -> bool:
        return self.start_date <= day <= self.end_date

    def status_on(self, day: date) -> OfferStatus:
        if self.start_date > day:
            return "scheduled"
        if self.end_date < day:
            return "ended"
        return "live"


class Save(Base):
    """A customer saving exactly one shop, reel, offer or catalog item (items: spec 011)."""

    __tablename__ = "saves"
    __table_args__ = (
        CheckConstraint(
            "num_nonnulls(shop_id, reel_id, offer_id, item_id) = 1", name="exactly_one_target"
        ),
        UniqueConstraint("user_id", "shop_id", name="uq_save_shop"),
        UniqueConstraint("user_id", "reel_id", name="uq_save_reel"),
        UniqueConstraint("user_id", "offer_id", name="uq_save_offer"),
        UniqueConstraint("user_id", "item_id", name="uq_save_item"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    shop_id: Mapped[int | None] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    reel_id: Mapped[int | None] = mapped_column(ForeignKey("reels.id", ondelete="CASCADE"), index=True)
    offer_id: Mapped[int | None] = mapped_column(ForeignKey("offers.id", ondelete="CASCADE"), index=True)
    item_id: Mapped[int | None] = mapped_column(ForeignKey("catalog_items.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CatalogItem(Base):
    """A product or service a shop lists with its price and free-form detail rows (spec 005)."""

    __tablename__ = "catalog_items"
    __table_args__ = (
        CheckConstraint("price_type = 'on_request' OR price IS NOT NULL", name="price_needed"),
        CheckConstraint("price IS NULL OR price >= 0", name="price_not_negative"),
        CheckConstraint("mrp IS NULL OR (price IS NOT NULL AND mrp > price)", name="mrp_above_price"),
        Index(
            "ix_catalog_items_search_trgm", "search_text",
            postgresql_using="gin", postgresql_ops={"search_text": "gin_trgm_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    price_type: Mapped[PriceType] = mapped_column(
        Enum("fixed", "from", "on_request", name="price_type"), default="fixed", server_default="fixed"
    )
    price: Mapped[float | None] = mapped_column(Numeric(10, 2, asdecimal=False))
    # The usual price (MRP) when the shop sells for less, e.g. MRP 200, selling at 150. Shown struck out.
    mrp: Mapped[float | None] = mapped_column(Numeric(10, 2, asdecimal=False))
    description: Mapped[str | None] = mapped_column(Text)
    # The cover photo: always image_urls[0], kept for cards, search and older clients.
    image_url: Mapped[str | None] = mapped_column(String(500))
    # Every photo in order (uploaded to our server or a web link); the first is the cover.
    image_urls: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    # Uploaded videos in order (app/catalog/videos.py), shown after the photos. Never the cover.
    video_urls: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    # Ordered list of {"title": ..., "details": ...}, e.g. Size → "7, 8, 9".
    details: Mapped[list[dict[str, str]]] = mapped_column(JSONB, default=list, server_default="[]")
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # Search tags by language: {"en": [...], "hi": [...], "gu": [...], "hinglish": [...], "gujlish": [...]}
    # (spec 008). search_text = lower(name + description + tags), rebuilt on every save, trigram-indexed.
    tags: Mapped[dict[str, list[str]]] = mapped_column(JSONB, default=dict, server_default="{}")
    search_text: Mapped[str] = mapped_column(Text, default="", server_default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    shop: Mapped[Shop] = relationship(back_populates="catalog_items")


@event.listens_for(CatalogItem, "before_insert")
@event.listens_for(CatalogItem, "before_update")
def _refresh_search_text(_mapper: Any, _conn: Any, item: CatalogItem) -> None:
    item.search_text = build_search_text(item.name, item.description, item.tags)
