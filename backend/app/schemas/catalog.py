"""Shopkeeper's own shop and catalog (spec 005, contracts/api.md)."""

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from app.offers.money import rupees
from app.schemas import ORMModel, ShopOut, check_web_url

PriceType = Literal["fixed", "from", "on_request"]

MAX_ROWS = 20
_PHONE = re.compile(r"^(?:\+?91)?[6-9]\d{9}$")
_HANDLE = re.compile(r"^[A-Za-z0-9._]{1,30}$")


def _text(min_len: int, max_len: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_len, max_length=max_len)]


def _opt(max_len: int):
    return Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=max_len)]


def _blank_to_none(v: str | None) -> str | None:
    return v or None


# ---------- Shop ----------

class ShopIn(BaseModel):
    """Create the shopkeeper's shop. PATCH uses ShopUpdateIn (every field optional)."""

    model_config = ConfigDict(extra="forbid")

    name: _text(2, 120)
    category_id: int
    area: _text(2, 120)
    address: _text(5, 255)
    latitude: Annotated[float, Field(ge=-90, le=90)]
    longitude: Annotated[float, Field(ge=-180, le=180)]
    opening_hours: _opt(120) = None
    phone: _opt(20) = None
    description: _opt(1000) = None
    instagram_handle: _opt(31) = None
    logo_url: _opt(500) = None
    cover_url: _opt(500) = None

    @field_validator("opening_hours", "description")
    @classmethod
    def _empty(cls, v: str | None) -> str | None:
        return _blank_to_none(v)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str | None) -> str | None:
        if not v:
            return None
        digits = re.sub(r"[\s-]", "", v)
        if not _PHONE.match(digits):
            raise ValueError("Enter a 10-digit Indian mobile number, like 98765 43210")
        return digits.removeprefix("+").removeprefix("91") if len(digits) > 10 else digits

    @field_validator("instagram_handle")
    @classmethod
    def _handle(cls, v: str | None) -> str | None:
        if not v:
            return None
        v = v.removeprefix("@")
        if not _HANDLE.match(v):
            raise ValueError("Use only letters, numbers, dots and underscores (up to 30)")
        return v

    @field_validator("logo_url", "cover_url")
    @classmethod
    def _url(cls, v: str | None) -> str | None:
        return check_web_url(_blank_to_none(v))


class ShopUpdateIn(ShopIn):
    name: _text(2, 120) | None = None  # type: ignore[assignment]
    category_id: int | None = None  # type: ignore[assignment]
    area: _text(2, 120) | None = None  # type: ignore[assignment]
    address: _text(5, 255) | None = None  # type: ignore[assignment]
    latitude: Annotated[float, Field(ge=-90, le=90)] | None = None  # type: ignore[assignment]
    longitude: Annotated[float, Field(ge=-180, le=180)] | None = None  # type: ignore[assignment]

    @model_validator(mode="after")
    def _both_coordinates(self) -> "ShopUpdateIn":
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Send latitude and longitude together")
        return self


class MyShop(ShopOut):
    latitude: float | None
    longitude: float | None
    item_count: int = 0


# ---------- Catalog ----------

class DetailRow(BaseModel):
    """One free-form row, e.g. Size → "7, 8, 9". Both parts are needed."""

    model_config = ConfigDict(extra="forbid")

    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] = ""
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] = ""

    @model_validator(mode="after")
    def _both(self) -> "DetailRow":
        if not self.title and not self.details:
            raise ValueError("This row is empty. Fill it in or remove it.")
        if not self.title:
            raise ValueError("Add a title for this row, like Size or Duration")
        if not self.details:
            raise ValueError("Add the details for this row, or remove it")
        return self


class CatalogItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: _text(2, 120)
    price_type: PriceType = "fixed"
    price: Annotated[float, Field(ge=0, le=10_000_000)] | None = None
    description: _opt(500) = None
    image_url: _opt(500) = None
    details: Annotated[list[DetailRow], Field(max_length=MAX_ROWS)] = Field(default_factory=list)
    is_visible: bool = True

    @field_validator("description")
    @classmethod
    def _empty(cls, v: str | None) -> str | None:
        return _blank_to_none(v)

    @field_validator("image_url")
    @classmethod
    def _url(cls, v: str | None) -> str | None:
        return check_web_url(_blank_to_none(v))

    @model_validator(mode="after")
    def _price(self) -> "CatalogItemIn":
        if self.price_type == "on_request":
            self.price = None
        elif self.price is None:
            raise ValueError("Enter a price, or choose 'Price on request'")
        return self


class CatalogItemUpdateIn(BaseModel):
    """Partial update. Price rules are checked on the merged item by the route."""

    model_config = ConfigDict(extra="forbid")

    name: _text(2, 120) | None = None
    price_type: PriceType | None = None
    price: Annotated[float, Field(ge=0, le=10_000_000)] | None = None
    description: _opt(500) = None
    image_url: _opt(500) = None
    details: Annotated[list[DetailRow], Field(max_length=MAX_ROWS)] | None = None
    is_visible: bool | None = None

    @field_validator("image_url")
    @classmethod
    def _url(cls, v: str | None) -> str | None:
        return check_web_url(_blank_to_none(v))


class CatalogItemOut(ORMModel):
    id: int
    name: str
    price_type: PriceType
    price: float | None
    price_label: str
    description: str | None
    image_url: str | None
    details: list[DetailRow]
    is_visible: bool
    position: int
    created_at: datetime
    updated_at: datetime


class CustomerCatalog(BaseModel):
    kind: Literal["product", "service"]
    items: list[CatalogItemOut]


def price_label(price_type: str, price: float | None) -> str:
    """₹1,999 · From ₹299 · Price on request · Free (spec 005 FR-016)."""
    if price_type == "on_request" or price is None:
        return "Price on request"
    if price == 0 and price_type == "fixed":
        return "Free"
    amount = _rupees(price)
    return f"From {amount}" if price_type == "from" else amount


def _rupees(value: float) -> str:
    """₹1,25,000, keeping paise only when the price is not whole."""
    whole = int(value)
    paise = round((value - whole) * 100)
    return rupees(whole) + (f".{paise:02d}" if paise else "")
