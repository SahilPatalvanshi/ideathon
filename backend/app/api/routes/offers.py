"""Offer types (public), merchant offer management and the customer offer list."""

from dataclasses import asdict
from datetime import date
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import joinedload

from app import images
from app.api.deps import CustomerUser, DbSession, MerchantUser
from app.catalog.saves import mark_saved_offers
from app.models import Offer, Reel, Shop, User
from app.offers.serialize import clean_offer_input, offer_out, suggested_title, with_counts
from app.offers.views import recent_viewers, record_view, viewer_summaries, viewers_by_area
from app.offers.views import totals as view_totals
from app.offers.types import OFFER_TYPES, OfferType, headline_for, summary_for
from app.schemas import (
    CustomerOfferPage,
    OfferDetail,
    OfferIn,
    OfferOut,
    OfferPreview,
    OfferShopInfo,
    AreaCount,
    OfferTypeOut,
    ShopAudience,
    ShopRecentViewerOut,
    ShopViewerOut,
    ShopViewerPage,
    ViewRecorded,
)

router = APIRouter(tags=["offers"])

STATUS_ORDER = {"live": 0, "scheduled": 1, "ended": 2}


@router.get("/offer-types", response_model=list[OfferTypeOut])
def offer_types() -> list[OfferTypeOut]:
    return [
        OfferTypeOut(key=d.key, name=d.name, example=d.example, icon=d.icon, fields=[asdict(f) for f in d.fields])
        for d in OFFER_TYPES.values()
    ]


# ---------- merchant ----------

def _own_shop(db: DbSession, user: User) -> Shop:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if shop is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Set up your shop before adding offers")
    return shop


def _own_offer(db: DbSession, user: User, offer_id: int) -> Offer:
    # Someone else's offer looks exactly like a missing one (404), so ids don't leak.
    offer = db.scalar(
        select(Offer)
        .join(Shop)
        .where(Offer.id == offer_id, Shop.owner_id == user.id)
        .options(joinedload(Offer.shop))
    )
    if offer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Offer not found")
    return offer


def _apply(offer: Offer, data: OfferIn) -> None:
    offer.offer_type = data.offer_type
    offer.title = data.title or suggested_title(data)
    offer.description = data.description
    offer.terms = data.terms
    offer.details = data.details
    offer.badge_text = data.badge_text
    offer.image_url = data.image_url
    offer.start_date = data.start_date  # type: ignore[assignment]  (required by clean_offer_input)
    offer.end_date = data.end_date  # type: ignore[assignment]


@router.get("/merchant/offers", response_model=list[OfferOut])
def my_offers(user: MerchantUser, db: DbSession) -> list[OfferOut]:
    today = date.today()
    offers = db.scalars(
        select(Offer).join(Shop).where(Shop.owner_id == user.id).options(joinedload(Offer.shop))
    ).all()
    offers = sorted(offers, key=lambda o: (STATUS_ORDER[o.status_on(today)], o.end_date, o.id))
    return with_counts(db, [offer_out(o, today) for o in offers])


@router.get("/merchant/offers/{offer_id}/viewers", response_model=ShopViewerPage)
def my_offer_viewers(offer_id: int, user: MerchantUser, db: DbSession) -> ShopViewerPage:
    offer = _own_offer(db, user, offer_id)
    [counted] = with_counts(db, [offer_out(offer, date.today())])
    items = [
        # Name and area only: merchants never receive a customer's email or phone.
        ShopViewerOut(full_name=v.user.full_name, area=v.user.area, views=v.views, last_viewed=v.last_viewed)
        for v in viewer_summaries(db, offer.id)
    ]
    by_area = [AreaCount(area=a, views=v, viewers=p) for a, v, p in viewers_by_area(db, [offer.id])]
    return ShopViewerPage(views=counted.views or 0, viewers=counted.viewers or 0, items=items, by_area=by_area)


@router.get("/merchant/offer-viewers", response_model=ShopAudience)
def my_offer_audience(user: MerchantUser, db: DbSession) -> ShopAudience:
    """Who viewed this shop's offers and from which areas. Names and areas only, never contact details."""
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if shop is None:
        return ShopAudience(views=0, viewers=0, by_area=[], recent=[])
    offer_ids = list(db.scalars(select(Offer.id).where(Offer.shop_id == shop.id)))
    views, viewers = view_totals(db, shop.id)
    return ShopAudience(
        views=views,
        viewers=viewers,
        by_area=[AreaCount(area=a, views=v, viewers=p) for a, v, p in viewers_by_area(db, offer_ids)],
        recent=[
            ShopRecentViewerOut(
                full_name=r.user.full_name, area=r.user.area, offer_id=r.offer.id, offer_title=r.offer.title,
                offer_headline=headline_for(r.offer.offer_type, r.offer.details, r.offer.badge_text),
                views=r.views, last_viewed=r.last_viewed,
            )
            for r in recent_viewers(db, shop.id)
        ],
    )


@router.post("/merchant/offers/preview", response_model=OfferPreview)
def preview_offer(data: OfferIn, user: MerchantUser) -> OfferPreview:
    data = clean_offer_input(data, require_dates=False)
    return OfferPreview(
        headline=headline_for(data.offer_type, data.details, data.badge_text),
        summary=summary_for(data.offer_type, data.details),
        title=data.title or suggested_title(data),
    )


@router.post("/merchant/offers", response_model=OfferOut, status_code=status.HTTP_201_CREATED)
def create_offer(data: OfferIn, user: MerchantUser, db: DbSession) -> OfferOut:
    shop = _own_shop(db, user)
    data = clean_offer_input(data, require_dates=True)
    offer = Offer(shop_id=shop.id)
    _apply(offer, data)
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return offer_out(offer, date.today())


@router.get("/merchant/offers/{offer_id}", response_model=OfferOut)
def get_offer(offer_id: int, user: MerchantUser, db: DbSession) -> OfferOut:
    return offer_out(_own_offer(db, user, offer_id), date.today())


@router.patch("/merchant/offers/{offer_id}", response_model=OfferOut)
def update_offer(offer_id: int, data: OfferIn, user: MerchantUser, db: DbSession) -> OfferOut:
    offer = _own_offer(db, user, offer_id)
    data = clean_offer_input(data, require_dates=True)
    old_image = offer.image_url
    _apply(offer, data)  # full replace: details of a previous type are dropped
    images.delete_unused(db, user.id, [old_image], [offer.image_url])
    db.commit()
    db.refresh(offer)
    return offer_out(offer, date.today())


@router.delete("/merchant/offers/{offer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_offer(offer_id: int, user: MerchantUser, db: DbSession) -> Response:
    offer = _own_offer(db, user, offer_id)
    db.execute(update(Reel).where(Reel.offer_id == offer.id).values(offer_id=None))
    images.delete_unused(db, user.id, [offer.image_url])
    db.delete(offer)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- customer ----------

def parse_types(types: str | None) -> list[OfferType]:
    if not types:
        return []
    parsed: list[OfferType] = []
    for raw in types.split(","):
        key = raw.strip()
        if not key:
            continue
        try:
            parsed.append(OfferType(key))
        except ValueError:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Unknown offer type '{key}'") from None
    return parsed


def _live_offer(db: DbSession, offer_id: int) -> Offer:
    today = date.today()
    offer = db.scalar(
        select(Offer)
        .where(Offer.id == offer_id, Offer.start_date <= today, Offer.end_date >= today)
        .options(joinedload(Offer.shop))
    )
    if offer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This offer has ended or doesn't exist")
    return offer


@router.get("/customer/offers/{offer_id}", response_model=OfferDetail)
def customer_offer_detail(offer_id: int, user: CustomerUser, db: DbSession) -> OfferDetail:
    offer = _live_offer(db, offer_id)
    shop = offer.shop
    detail = OfferDetail(
        **offer_out(offer, date.today()).model_dump(),
        shop=OfferShopInfo(
            name=shop.name, area=shop.area, address=shop.address, phone=shop.phone,
            opening_hours=shop.opening_hours, instagram_handle=shop.instagram_handle,
            google_maps_url=shop.google_maps_url,
        ),
    )
    mark_saved_offers(db, user.id, [detail])
    return detail


@router.post("/customer/offers/{offer_id}/views", response_model=ViewRecorded)
def customer_view_offer(offer_id: int, user: CustomerUser, db: DbSession, response: Response) -> ViewRecorded:
    offer = _live_offer(db, offer_id)
    counted = record_view(db, offer.id, user.id)
    response.status_code = status.HTTP_201_CREATED if counted else status.HTTP_200_OK
    return ViewRecorded(counted=counted)


@router.get("/customer/offers", response_model=CustomerOfferPage)
def customer_offers(
    user: CustomerUser,
    db: DbSession,
    types: Annotated[str | None, Query(description="Comma-separated offer type keys", max_length=400)] = None,
) -> CustomerOfferPage:
    today = date.today()
    live = (Offer.start_date <= today, Offer.end_date >= today)
    wanted = parse_types(types)

    counts = dict.fromkeys((t.value for t in OfferType), 0)
    for offer_type, n in db.execute(select(Offer.offer_type, func.count()).where(*live).group_by(Offer.offer_type)):
        counts[offer_type.value] = n

    query = select(Offer).where(*live).options(joinedload(Offer.shop)).order_by(Offer.end_date, Offer.id)
    if wanted:
        query = query.where(Offer.offer_type.in_(wanted))
    items = mark_saved_offers(db, user.id, [offer_out(o, today) for o in db.scalars(query)])
    return CustomerOfferPage(items=items, counts=counts, total=sum(counts.values()))
