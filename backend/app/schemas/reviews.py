from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints, field_validator


class ReviewIn(BaseModel):
    stars: Annotated[int, Field(strict=True, ge=1, le=5)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None

    @field_validator("body")
    @classmethod
    def _blank_is_none(cls, value: str | None) -> str | None:
        return value or None


class ReviewOut(BaseModel):
    id: int
    stars: int
    body: str | None
    author_name: str
    is_mine: bool
    updated_at: datetime


class ShopReviews(BaseModel):
    average: float | None  # one decimal; null until someone rates the shop
    count: int
    breakdown: dict[int, int]  # stars -> how many people gave them, 5 down to 1
    mine: ReviewOut | None
    items: list[ReviewOut]  # newest first, at most 50
