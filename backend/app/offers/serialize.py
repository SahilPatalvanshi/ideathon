"""Turn Offer rows into API responses, and check offer input against its type."""

from datetime import date

from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from app.models import Offer
from app.offers.types import OFFER_TYPES, OfferType, discount_percent, headline_for, summary_for, validate_details
from app.schemas import OfferIn, OfferOut


def offer_out(offer: Offer, today: date) -> OfferOut:
    definition = OFFER_TYPES[offer.offer_type]
    status = offer.status_on(today)
    return OfferOut(
        id=offer.id,
        shop_id=offer.shop_id,
        shop_name=offer.shop.name if offer.shop else None,
        shop_area=offer.shop.area if offer.shop else None,
        offer_type=offer.offer_type,
        type_name=definition.name,
        type_icon=definition.icon,
        title=offer.title,
        headline=headline_for(offer.offer_type, offer.details, offer.badge_text),
        summary=summary_for(offer.offer_type, offer.details),
        description=offer.description,
        terms=offer.terms,
        details=offer.details,
        badge_text=offer.badge_text,
        image_url=offer.image_url,
        discount_percent=discount_percent(offer.offer_type, offer.details),
        start_date=offer.start_date,
        end_date=offer.end_date,
        status=status,
        is_active=status == "live",
    )


def with_counts(db, items: list[OfferOut]) -> list[OfferOut]:
    """Fill `views` and `viewers` on offer responses (shopkeeper and admin only)."""
    from app.offers.views import counts_for  # local import: views imports models

    counts = counts_for(db, [o.id for o in items])
    for item in items:
        item.views, item.viewers = counts.get(item.id, (0, 0))
    return items


def _error(loc: tuple, msg: str, value: object = None) -> dict:
    return {"type": "value_error", "loc": ("body", *loc), "msg": msg, "input": value}


def clean_offer_input(data: OfferIn, *, require_dates: bool) -> OfferIn:
    """Validate `details` for the chosen type and normalise the input.

    Raises RequestValidationError (HTTP 422) with locations like ("body", "details", "buy_qty").
    """
    errors: list[dict] = []
    try:
        details = validate_details(data.offer_type, data.details).model_dump(mode="json", exclude_none=True)
    except ValidationError as exc:
        details = {}
        for err in exc.errors():
            msg = err["msg"].removeprefix("Value error, ")
            if err["type"] == "extra_forbidden":
                msg = f"'{err['loc'][-1]}' isn't used by this offer type"
            errors.append(_error(("details", *err["loc"]), msg, err.get("input")))

    if require_dates:
        for name in ("start_date", "end_date"):
            if getattr(data, name) is None:
                errors.append(_error((name,), "Pick a date"))
    if data.start_date and data.end_date and data.end_date < data.start_date:
        errors.append(_error(("end_date",), "End date can't be before the start date", str(data.end_date)))
    if errors:
        raise RequestValidationError(errors)

    blank = lambda v: v or None  # noqa: E731  ("" -> None)
    return data.model_copy(
        update={
            "details": details,
            "title": blank(data.title),
            "description": blank(data.description),
            "terms": blank(data.terms),
            "badge_text": blank(data.badge_text) if data.offer_type == OfferType.CUSTOM else None,
        }
    )


def suggested_title(data: OfferIn) -> str:
    if data.offer_type == OfferType.CUSTOM:
        return data.badge_text.title() if data.badge_text else "Special offer"
    summary = summary_for(data.offer_type, data.details)
    return (summary[:1].upper() + summary[1:])[:120]
