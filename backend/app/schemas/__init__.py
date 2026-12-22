import re
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, computed_field, field_validator

from app.core.cities import check_city
from app.users.profile import check_date_of_birth, check_gender, check_interests, check_language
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
    city: str = Field(max_length=60)
    # Admin can never be chosen at signup.
    role: Literal["customer", "merchant"]

    _strong = field_validator("password")(_check_password_strength)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip()

    _city = field_validator("city")(check_city)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(ORMModel):
    id: int
    email: EmailStr
    full_name: str
    phone: str | None
    area: str | None
    city: str | None = None
    gender: str | None = None
    date_of_birth: date | None = None
    interests: list[str] = []
    preferred_language: str | None = None
    bio: str | None = None
    photo_file: str | None = Field(default=None, exclude=True)
    role: Role
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None

    @computed_field  # type: ignore[prop-decorator]
    @property
    def photo_url(self) -> str | None:
        """Served only to logged-in users; the file name in the query busts caches after a change."""
        if not self.photo_file:
            return None
        return f"/api/users/{self.id}/photo?v={self.photo_file.split('.')[0]}"


class ProfileUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    area: str | None = Field(default=None, max_length=120)
    city: str | None = Field(default=None, max_length=60)
    gender: str | None = None
    date_of_birth: date | None = None
    interests: list[str] | None = Field(default=None, max_length=20)
    preferred_language: str | None = None
    bio: str | None = Field(default=None, max_length=160)

    _city = field_validator("city")(check_city)
    _gender = field_validator("gender")(check_gender)
    _dob = field_validator("date_of_birth")(check_date_of_birth)
    _interests = field_validator("interests")(check_interests)
    _language = field_validator("preferred_language")(check_language)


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

class OfferIdeaOut(BaseModel):
    title: str
    offer_type: OfferType
    details: dict[str, Any]


class CategoryOut(ORMModel):
    id: int
    name: str
    slug: str
    icon: str
    kind: Literal["product", "service"] = "product"
    # Filled by GET /categories from app/catalog/categories.py; empty where a shop embeds its category.
    tagline: str | None = None
    examples: list[str] = Field(default_factory=list)
    offer_ideas: list[OfferIdeaOut] = Field(default_factory=list)
    row_suggestions: list[str] = Field(default_factory=list)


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
    logo_url: str | None = None
    cover_url: str | None = None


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
    image_url: str | None = None
    # Whole-number discount derived from the type's details; None when the type has no percentage.
    discount_percent: int | None = None
    # Filled only for merchants (own offers) and admins.
    views: int | None = None
    viewers: int | None = None
    # Filled only for customers browsing offers; None means "don't show a Save button".
    is_saved: bool | None = None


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
    """What a merchant may know about a viewer: no email or phone (spec FR-007)."""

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


_OWN_PHOTO = re.compile(r"/catalog/[a-z0-9-]+\.jpg|/api/catalog-photos/[0-9a-f]{32}\.jpg|/api/images/[0-9a-f]{32}\.jpg")


def check_web_url(value: str | None) -> str | None:
    """Allow only http(s) links (or empty), so no javascript: or data: URLs reach the page."""
    if not value:
        return None
    if _OWN_PHOTO.fullmatch(value):
        return value  # a demo product photo (spec 011) or one a merchant uploaded
    if not value.lower().startswith(("https://", "http://")) or any(c.isspace() for c in value):
        raise ValueError("Enter a full web link starting with https://")
    return value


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
    image_url: _opt_text(500) = None
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("image_url")
    @classmethod
    def _web_url(cls, v: str | None) -> str | None:
        return check_web_url(v)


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


class ReelShop(BaseModel):
    id: int
    name: str
    area: str | None = None
    logo_url: str | None = None
    category_name: str | None = None
    category_slug: str | None = None


class ReelProductOut(BaseModel):
    id: int
    name: str
    price_type: str
    price: float | None
    image_url: str | None = None


class ReelOut(BaseModel):
    """A reel (spec 006). Media URLs point at our own backend; offer is None for customers once it ends."""

    id: int
    status: str = "live"
    caption: str | None
    error: str | None = None
    video_url: str | None
    thumbnail_url: str | None
    duration_seconds: float | None = None
    created_at: datetime
    shop_id: int
    shop_name: str | None = None
    shop: ReelShop | None = None
    distance_m: int | None = None
    offer: OfferOut | None = None
    products: list[ReelProductOut] = []
    views: int
    likes: int
    saves: int = 0
    comments: int = 0
    shares: int = 0
    liked: bool = False
    saved: bool = False
    reported: bool = False
    open_reports: int = 0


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


class MerchantDashboard(BaseModel):
    shop: ShopOut | None
    rating: float | None = None  # one decimal; null until someone rates the shop
    rating_count: int = 0
    totals: dict[str, int]
    reels: list[ReelOut]
    offers: list[OfferOut]


class CustomerDashboard(BaseModel):
    categories: list[CategoryWithCount]
    featured_offers: list[OfferOut]
    recent_reels: list[ReelOut]
    saved_counts: dict[str, int]


# ---------- Nearby shops and shop profile (spec 004) ----------

class BestOffer(BaseModel):
    id: int
    title: str
    headline: str
    discount_percent: int | None
    end_date: date


class ItemPhoto(BaseModel):
    id: int
    name: str
    image_url: str


class NearbyShop(BaseModel):
    id: int
    name: str
    category: CategoryOut | None
    address: str
    area: str | None
    latitude: float
    longitude: float
    distance_m: int | None
    logo_url: str | None
    active_offer_count: int
    max_discount: int | None
    best_offer: BestOffer | None
    # What the shop sells, so one without a live offer still says something useful.
    item_count: int = 0
    price_from: str | None = None  # e.g. "From ₹199"; null when no item has a price
    item_photos: list[ItemPhoto] = []
    # Average stars from customers, one decimal; null until someone rates the shop.
    rating: float | None = None
    rating_count: int = 0


class MapBounds(BaseModel):
    min_lat: float
    max_lat: float
    min_lng: float
    max_lng: float


class NearbyShopPage(BaseModel):
    located: bool
    radius: int | None
    total: int
    items: list[NearbyShop]
    # "In the city" mode (spec 011): the city searched and its bounds, for fitting the map.
    city: str | None = None
    bounds: MapBounds | None = None


class ShopProfile(ShopOut):
    latitude: float | None
    longitude: float | None
    distance_m: int | None = None
    active_offer_count: int
    reel_count: int
    is_saved: bool
    directions_url: str | None
    item_count: int = 0  # visible catalog items (spec 005)
    # Average stars from customers, one decimal; null until someone rates the shop.
    rating: float | None = None
    rating_count: int = 0


class SaveState(BaseModel):
    saved: bool


class PlaceOut(BaseModel):
    """An area for the Nearby map, e.g. "Satellite, Ahmedabad"."""

    label: str
    area: str | None
    city: str | None
    latitude: float
    longitude: float
