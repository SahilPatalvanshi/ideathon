from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import Role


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


class OfferOut(ORMModel):
    id: int
    title: str
    description: str | None
    discount_percent: int
    start_date: date
    end_date: date
    shop_id: int
    shop_name: str | None = None
    shop_area: str | None = None
    is_active: bool = True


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
