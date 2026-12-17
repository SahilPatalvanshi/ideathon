from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from app.models.user import Role
from app.offers.types import OfferType


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Auth & users ----------

def _check_password_strength(value: str) -> str:
    if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
        raise ValueError("Password must contain at least one letter and one number")
    return value


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    area: str | None = Field(default=None, max_length=120)
    # Admin can never be chosen at signup.
    role: Literal["customer", "shopkeeper"]

    _strong = field_validator("password")(_check_password_strength)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip()


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(ORMModel):
    id: int
    email: EmailStr
    full_name: str
    phone: str | None
    area: str | None
    role: Role
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


class ProfileUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    area: str | None = Field(default=None, max_length=120)


class AdminCreateIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)

    _strong = field_validator("password")(_check_password_strength)


class AdminUserUpdateIn(BaseModel):
    is_active: bool | None = None
    role: Role | None = None


class UserPage(BaseModel):
    items: list[UserOut]
    total: int
    page: int
    page_size: int


# ---------- Shop data ----------

class CategoryOut(ORMModel):
    id: int
    name: str
    slug: str
    icon: str


class CategoryWithCount(CategoryOut):
    shop_count: int


class ShopOut(ORMModel):
    id: int
    name: str
    description: str | None
    opening_hours: str | None
    address: str
    area: str | None
    phone: str | None
    instagram_handle: str | None
    google_maps_url: str | None
    category: CategoryOut | None


OfferStatus = Literal["scheduled", "live", "ended"]


class OfferOut(BaseModel):
    id: int
    shop_id: int
    shop_name: str | None = None
    shop_area: str | None = None
    offer_type: OfferType
    type_name: str
    type_icon: str
    title: str
    headline: str
    summary: str
    description: str | None
    terms: str | None
    details: dict[str, Any]
    badge_text: str | None
    start_date: date
    end_date: date
    status: OfferStatus
    is_active: bool
    # Filled only for shopkeepers (own offers) and admins.
    views: int | None = None
    viewers: int | None = None


class OfferShopInfo(BaseModel):
    name: str
    area: str | None
    address: str
    phone: str | None
    opening_hours: str | None
    instagram_handle: str | None
    google_maps_url: str | None


class OfferDetail(OfferOut):
    shop: OfferShopInfo


class ViewRecorded(BaseModel):
    counted: bool


class ShopViewerOut(BaseModel):
    """What a shopkeeper may know about a viewer: no email or phone (spec FR-007)."""

    full_name: str
    area: str | None
    views: int
    last_viewed: datetime


class AdminViewerOut(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone: str | None
    area: str | None
    is_active: bool
    views: int
    first_viewed: datetime
    last_viewed: datetime


class AreaCount(BaseModel):
    area: str
    views: int
    viewers: int


class ShopViewerPage(BaseModel):
    views: int
    viewers: int
    items: list[ShopViewerOut]
    by_area: list[AreaCount] = []


class ShopRecentViewerOut(BaseModel):
    """A recent viewer of one of the shop's offers. Name and area only (spec FR-007, FR-011)."""

    full_name: str
    area: str | None
    offer_id: int
    offer_title: str
    offer_headline: str
    views: int
    last_viewed: datetime


class ShopAudience(BaseModel):
    views: int
    viewers: int
    by_area: list[AreaCount]
    recent: list[ShopRecentViewerOut]


class AdminViewerPage(BaseModel):
    offer: OfferOut
    views: int
    viewers: int
    items: list[AdminViewerOut]


class AdminOfferPage(BaseModel):
    items: list[OfferOut]
    total: int
    page: int
    page_size: int
    totals: dict[str, int]


def _opt_text(max_len: int):
    return Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=max_len)]


class OfferIn(BaseModel):
    """Create, replace or preview an offer.

    `details` is checked against the model for `offer_type` by app.offers.serialize.clean_offer_input,
    which reports errors at ("body", "details", <field>) so the form can show them next to each field.
    """

    model_config = ConfigDict(extra="forbid")

    offer_type: OfferType
    title: _opt_text(120) = None
    description: _opt_text(1000) = None
    terms: _opt_text(1000) = None
    details: dict[str, Any] = Field(default_factory=dict)
    badge_text: _opt_text(24) = None
    start_date: date | None = None
    end_date: date | None = None


class OfferPreview(BaseModel):
    headline: str
    summary: str
    title: str


class OfferTypeField(BaseModel):
    name: str
    label: str
    kind: str
    required: bool
    help: str | None = None
    placeholder: str | None = None
    min: int | None = None
    max: int | None = None
    options: list[dict[str, str]] = []
    show_when: dict[str, str] | None = None


class OfferTypeOut(BaseModel):
    key: OfferType
    name: str
    example: str
    icon: str
    fields: list[OfferTypeField]


class CustomerOfferPage(BaseModel):
    items: list[OfferOut]
    counts: dict[str, int]
    total: int


class ReelOut(ORMModel):
    id: int
    caption: str | None
    video_url: str
    thumbnail_url: str | None
    views: int
    likes: int
    saves: int = 0
    created_at: datetime
    shop_id: int
    shop_name: str | None = None
    offer: OfferOut | None = None


# ---------- Dashboards ----------

class AdminStats(BaseModel):
    users_by_role: dict[str, int]
    active_users: int
    inactive_users: int
    shops: int
    reels: int
    active_offers: int
    expired_offers: int
    signups_last_7_days: int
    offer_views: int = 0
    offer_viewers: int = 0
    recent_users: list[UserOut]


class ShopkeeperDashboard(BaseModel):
    shop: ShopOut | None
    totals: dict[str, int]
    reels: list[ReelOut]
    offers: list[OfferOut]


class CustomerDashboard(BaseModel):
    categories: list[CategoryWithCount]
    featured_offers: list[OfferOut]
    recent_reels: list[ReelOut]
    saved_counts: dict[str, int]
