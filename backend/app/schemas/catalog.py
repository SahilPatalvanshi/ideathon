"""Merchant's own shop and catalog (spec 005, contracts/api.md)."""

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationInfo,
    field_validator,
    model_validator,
)

from app.catalog.tags import MAX_PER_LANG, normalize, tag_problem
from app.offers.money import rupees
from app.offers.types import OfferType
from app.schemas import CategoryOut, OfferOut, ORMModel, ShopOut, check_web_url

PriceType = Literal["fixed", "from", "on_request"]

MAX_ROWS = 20
MAX_PHOTOS = 8
MAX_VIDEOS = 3
MRP_MESSAGE = "The original price (MRP) must be more than the selling price"
_PHONE = re.compile(r"^(?:\+?91)?[6-9]\d{9}$")
_HANDLE = re.compile(r"^[A-Za-z0-9._]{1,30}$")


def _text(min_len: int, max_len: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_len, max_length=max_len)]


def _opt(max_len: int):
    return Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=max_len)]


def _blank_to_none(v: str | None) -> str | None:
    return v or None


# ---------- Search tags (spec 008) ----------

def _tag(lang: str):
    def check(value: str) -> str:
        tag = normalize(value)
        problem = tag_problem(lang, tag)
        if problem:
            raise ValueError(problem)
        return tag

    return Annotated[str, AfterValidator(check)]


def _unique(values: list[str]) -> list[str]:
    return list(dict.fromkeys(values))


def _tag_list(lang: str):
    return Annotated[list[_tag(lang)], Field(max_length=MAX_PER_LANG), AfterValidator(_unique)]


class TagSet(BaseModel):
    """Search words by language. hi = Devanagari, gu = Gujarati, the rest in English letters."""

    model_config = ConfigDict(extra="forbid")

    en: _tag_list("en") = Field(default_factory=list)
    hi: _tag_list("hi") = Field(default_factory=list)
    gu: _tag_list("gu") = Field(default_factory=list)
    hinglish: _tag_list("hinglish") = Field(default_factory=list)
    gujlish: _tag_list("gujlish") = Field(default_factory=list)


class GenerateTagsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: _text(2, 120)
    description: _opt(500) = None


class GenerateTagsOut(BaseModel):
    tags: TagSet
    model: str


# ---------- Shop ----------

class ShopIn(BaseModel):
    """Create the merchant's shop. PATCH uses ShopUpdateIn (every field optional)."""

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


_Amount = Annotated[float, Field(ge=0, le=10_000_000)]
_PhotoUrl = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]


# Videos are only ever our own uploads (app/catalog/videos.py), never outside links.
_VideoUrl = Annotated[str, StringConstraints(pattern=r"^/api/catalog-videos/[0-9a-f]{32}\.mp4$")]
_VideoUrls = Annotated[list[_VideoUrl], Field(max_length=MAX_VIDEOS), AfterValidator(_unique)]


def _clean_photos(urls: list[str] | None) -> list[str] | None:
    """Drop blanks and repeats, and allow only http(s) links or our own photo URLs."""
    if urls is None:
        return None
    return list(dict.fromkeys(check_web_url(u) for u in urls if u))  # type: ignore[misc]


def check_mrp(price_type: str, price: float | None, mrp: float | None) -> float | None:
    """The MRP to store: none for 'Price on request', otherwise more than the selling price."""
    if price_type == "on_request" or price is None or not mrp:
        return None
    if mrp <= price:
        raise ValueError(MRP_MESSAGE)
    return mrp


class CatalogItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: _text(2, 120)
    price_type: PriceType = "fixed"
    price: _Amount | None = None
    # Optional usual price (MRP) when selling for less, e.g. MRP 200, price 150.
    mrp: _Amount | None = None
    description: _opt(500) = None
    image_url: _opt(500) = None
    # Every photo in order; the first is the cover. image_url is set from it.
    image_urls: Annotated[list[_PhotoUrl], Field(max_length=MAX_PHOTOS)] | None = None
    video_urls: _VideoUrls = Field(default_factory=list)
    details: Annotated[list[DetailRow], Field(max_length=MAX_ROWS)] = Field(default_factory=list)
    is_visible: bool = True
    tags: TagSet = Field(default_factory=TagSet)

    @field_validator("description")
    @classmethod
    def _empty(cls, v: str | None) -> str | None:
        return _blank_to_none(v)

    @field_validator("image_url")
    @classmethod
    def _url(cls, v: str | None) -> str | None:
        return check_web_url(_blank_to_none(v))

    @field_validator("image_urls")
    @classmethod
    def _urls(cls, v: list[str] | None) -> list[str] | None:
        return _clean_photos(v)

    @field_validator("mrp")
    @classmethod
    def _mrp(cls, v: float | None, info: ValidationInfo) -> float | None:
        # Checked here (not in _price) so the error points at the MRP field.
        return check_mrp(info.data.get("price_type", "fixed"), info.data.get("price"), v)

    @model_validator(mode="after")
    def _price(self) -> "CatalogItemIn":
        if self.price_type == "on_request":
            self.price = None
        elif self.price is None:
            raise ValueError("Enter a price, or choose 'Price on request'")
        if self.image_urls is None:
            self.image_urls = [self.image_url] if self.image_url else []
        self.image_url = self.image_urls[0] if self.image_urls else None
        return self


class CatalogItemUpdateIn(BaseModel):
    """Partial update. Price and photo rules are checked on the merged item by the route."""

    model_config = ConfigDict(extra="forbid")

    name: _text(2, 120) | None = None
    price_type: PriceType | None = None
    price: _Amount | None = None
    mrp: _Amount | None = None
    description: _opt(500) = None
    image_url: _opt(500) = None
    image_urls: Annotated[list[_PhotoUrl], Field(max_length=MAX_PHOTOS)] | None = None
    video_urls: _VideoUrls | None = None
    details: Annotated[list[DetailRow], Field(max_length=MAX_ROWS)] | None = None
    is_visible: bool | None = None
    tags: TagSet | None = None

    @field_validator("image_url")
    @classmethod
    def _url(cls, v: str | None) -> str | None:
        return check_web_url(_blank_to_none(v))

    @field_validator("image_urls")
    @classmethod
    def _urls(cls, v: list[str] | None) -> list[str] | None:
        return _clean_photos(v)


class CatalogPhotoOut(BaseModel):
    url: str


class CatalogVideoOut(BaseModel):
    url: str


class CatalogItemOut(ORMModel):
    id: int
    name: str
    price_type: PriceType
    price: float | None
    price_label: str
    # The struck-out usual price, e.g. "₹200", and the saving, e.g. 25 (% off). None without an MRP.
    mrp: float | None = None
    mrp_label: str | None = None
    discount_percent: int | None = None
    description: str | None
    image_url: str | None
    image_urls: list[str] = Field(default_factory=list)
    video_urls: list[str] = Field(default_factory=list)
    details: list[DetailRow]
    is_visible: bool
    position: int
    tags: TagSet
    created_at: datetime
    updated_at: datetime
    is_saved: bool = False  # for customers (spec 011)


class CustomerCatalog(BaseModel):
    kind: Literal["product", "service"]
    items: list[CatalogItemOut]


# ---------- Item search (spec 008) ----------

class SearchShop(BaseModel):
    id: int
    name: str
    area: str | None


class ItemSearchResult(BaseModel):
    id: int
    name: str
    price_label: str
    description: str | None
    image_url: str | None
    kind: Literal["product", "service"]
    shop: SearchShop
    distance_m: int | None
    is_saved: bool = False
    # Of the shop, not of the item; null until someone rates the shop.
    shop_rating: float | None = None
    shop_rating_count: int = 0


class ItemSearchPage(BaseModel):
    query: str
    located: bool
    exact: bool = False  # every item has all the words of the query (only when that was asked for)
    total: int
    items: list[ItemSearchResult]


class OfferSearchResult(OfferOut):
    distance_m: int | None


class OfferSearchPage(BaseModel):
    query: str
    located: bool
    total: int
    # Matches per kind of offer with every filter except the kind itself, for the filter chips.
    counts: dict[OfferType, int]
    items: list[OfferSearchResult]


# ---------- Product page (spec 012) ----------

class ItemShop(SearchShop):
    """The shop that sells the item. Contact details stay on the shop's own page."""

    category: CategoryOut | None
    logo_url: str | None
    distance_m: int | None


class ItemDetail(BaseModel):
    id: int
    name: str
    price_label: str
    mrp_label: str | None = None
    discount_percent: int | None = None
    description: str | None
    image_url: str | None
    image_urls: list[str] = Field(default_factory=list)
    video_urls: list[str] = Field(default_factory=list)
    kind: Literal["product", "service"]
    details: list[DetailRow]
    is_saved: bool
    shop: ItemShop


def price_label(price_type: str, price: float | None) -> str:
    """₹1,999 · From ₹299 · Price on request · Free (spec 005 FR-016)."""
    if price_type == "on_request" or price is None:
        return "Price on request"
    if price == 0 and price_type == "fixed":
        return "Free"
    amount = _rupees(price)
    return f"From {amount}" if price_type == "from" else amount


def mrp_info(price_type: str, price: float | None, mrp: float | None) -> tuple[str | None, int | None]:
    """("₹200", 25) for MRP ₹200 selling at ₹150; (None, None) when there is no lower price."""
    if price_type == "on_request" or price is None or not mrp or mrp <= price:
        return None, None
    return _rupees(mrp), max(1, int((mrp - price) * 100 / mrp))


def photos_of(image_url: str | None, image_urls: list[str] | None) -> list[str]:
    """Every photo of an item; items saved before multi-photo support have only image_url."""
    return list(image_urls or []) or ([image_url] if image_url else [])


def _rupees(value: float) -> str:
    """₹1,25,000, keeping paise only when the price is not whole."""
    whole = int(value)
    paise = round((value - whole) * 100)
    return rupees(whole) + (f".{paise:02d}" if paise else "")
