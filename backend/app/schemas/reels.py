"""Request and response models for reels (spec 006). ReelOut itself lives in app.schemas."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.schemas import OfferOut, ReelOut

Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
Caption = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]

MAX_PRODUCTS = 5


class ReelUpdate(BaseModel):
    """PATCH body. Fields left out stay as they are; offer_id null removes the offer."""

    caption: Caption | None = None
    offer_id: int | None = None
    product_ids: list[int] | None = Field(default=None, max_length=MAX_PRODUCTS)


class ReelOptionProduct(BaseModel):
    id: int
    name: str
    price_type: str
    price: float | None


class ReelOptions(BaseModel):
    """What a shopkeeper can attach: their live offers and visible catalog items."""

    offers: list[OfferOut]
    products: list[ReelOptionProduct]


class ReelPage(BaseModel):
    items: list[ReelOut]
    next_offset: int | None
    located: bool


class LikeState(BaseModel):
    liked: bool
    likes: int


class CountState(BaseModel):
    count: int


class CommentIn(BaseModel):
    body: Body


class CommentOut(BaseModel):
    id: int
    body: str
    created_at: datetime
    author_name: str
    is_shop: bool
    is_mine: bool
    replies: list["CommentOut"] = []


ReportReason = Literal["spam", "wrong_offer", "inappropriate", "fake_shop", "other"]


class ReportIn(BaseModel):
    reason: ReportReason
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None

    @model_validator(mode="after")
    def _note_for_other(self) -> "ReportIn":
        if self.reason == "other" and not self.note:
            raise ValueError("Please tell us what is wrong")
        return self


class ReportOut(BaseModel):
    id: int
    reason: ReportReason
    note: str | None
    status: Literal["open", "dismissed", "resolved"]
    reporter_name: str
    reporter_email: str
    created_at: datetime
    reviewed_at: datetime | None = None
    reviewed_by: str | None = None


class ReportedReel(BaseModel):
    reel: ReelOut
    open_count: int
    total_count: int
    last_reported_at: datetime
    reports: list[ReportOut]
