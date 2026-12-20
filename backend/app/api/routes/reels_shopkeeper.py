"""A shopkeeper's own reels (spec 012): upload, list, edit, delete, and their comments.

Another shop's reel or comment looks exactly like a missing one (404), so ids don't leak.
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import DbSession, ShopkeeperUser
from app.models import CatalogItem, Offer, Reel, ReelComment, ReelProduct, Shop, User
from app.offers.serialize import offer_out
from app.reels import media
from app.reels.comments import add_comment, comments_for, delete_comment
from app.reels.processing import process_reel
from app.reels.serialize import owner_reels_out, reel_load_options
from app.schemas import ReelOut
from app.schemas.reels import MAX_PRODUCTS, CommentIn, CommentOut, ReelOptionProduct, ReelOptions, ReelUpdate

router = APIRouter(prefix="/shopkeeper", tags=["reels (shopkeeper)"])

# Multipart overhead on top of the 50 MB video: refuse obviously too-big bodies before reading them.
MAX_BODY = media.MAX_UPLOAD_BYTES + 1024 * 1024


def _invalid(field: str, msg: str) -> HTTPException:
    return HTTPException(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        [{"type": "value_error", "loc": ["body", field], "msg": msg, "input": None}],
    )


def _own_shop(db: Session, user: User) -> Shop:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if shop is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Set up your shop before posting reels")
    return shop


def _own_reel(db: Session, user: User, reel_id: int) -> Reel:
    reel = db.scalar(
        select(Reel).join(Shop, Shop.id == Reel.shop_id)
        .where(Reel.id == reel_id, Shop.owner_id == user.id)
        .options(*reel_load_options())
    )
    if reel is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Reel not found")
    return reel


def _check_offer(db: Session, shop: Shop, offer_id: int | None, current: int | None = None) -> int | None:
    """The offer must be this shop's and live today (an already attached one may stay as it is)."""
    if offer_id is None:
        return None
    offer = db.get(Offer, offer_id)
    if offer is None or offer.shop_id != shop.id:
        raise _invalid("offer_id", "Pick one of your own offers")
    if offer_id != current and not offer.is_active_on(date.today()):
        raise _invalid("offer_id", "Only a live offer can be attached to a reel")
    return offer_id


def _check_products(db: Session, shop: Shop, product_ids: list[int]) -> list[int]:
    ids = list(dict.fromkeys(product_ids))  # keep order, drop repeats
    if len(ids) > MAX_PRODUCTS:
        raise _invalid("product_ids", f"Attach at most {MAX_PRODUCTS} products")
    if ids:
        found = set(db.scalars(select(CatalogItem.id).where(CatalogItem.id.in_(ids), CatalogItem.shop_id == shop.id)))
        if found != set(ids):
            raise _invalid("product_ids", "Pick products from your own catalog")
    return ids


def _set_products(reel: Reel, ids: list[int]) -> None:
    reel.product_links = [ReelProduct(item_id=item_id, position=n) for n, item_id in enumerate(ids)]


def _parse_ids(raw: str | None) -> list[int]:
    if not raw or not raw.strip():
        return []
    try:
        return [int(part) for part in raw.split(",") if part.strip()]
    except ValueError:
        raise _invalid("product_ids", "Products must be a comma-separated list of ids") from None


def _one(db: Session, reel: Reel) -> ReelOut:
    return owner_reels_out(db, [reel], date.today())[0]


@router.get("/reel-options", response_model=ReelOptions)
def reel_options(user: ShopkeeperUser, db: DbSession) -> ReelOptions:
    shop = _own_shop(db, user)
    today = date.today()
    offers = db.scalars(
        select(Offer).where(Offer.shop_id == shop.id, Offer.start_date <= today, Offer.end_date >= today)
        .options(joinedload(Offer.shop)).order_by(Offer.end_date)
    ).all()
    items = db.scalars(
        select(CatalogItem).where(CatalogItem.shop_id == shop.id).order_by(CatalogItem.position, CatalogItem.id)
    ).all()
    return ReelOptions(
        offers=[offer_out(o, today) for o in offers],
        products=[ReelOptionProduct(id=i.id, name=i.name, price_type=i.price_type, price=i.price) for i in items],
    )


@router.get("/reels", response_model=list[ReelOut])
def my_reels(user: ShopkeeperUser, db: DbSession) -> list[ReelOut]:
    reels = db.scalars(
        select(Reel).join(Shop, Shop.id == Reel.shop_id).where(Shop.owner_id == user.id)
        .options(*reel_load_options()).order_by(Reel.created_at.desc(), Reel.id.desc())
    ).unique().all()
    return owner_reels_out(db, reels, date.today())


@router.post("/reels", response_model=ReelOut, status_code=status.HTTP_202_ACCEPTED)
async def upload_reel(
    request: Request,
    user: ShopkeeperUser,
    db: DbSession,
    background: BackgroundTasks,
    video: Annotated[UploadFile, File(description="MP4, MOV or WebM, at most 50 MB and 90 seconds")],
    caption: Annotated[str | None, Form(max_length=300)] = None,
    offer_id: Annotated[int | None, Form()] = None,
    product_ids: Annotated[str | None, Form(description="Comma-separated catalog item ids")] = None,
) -> ReelOut:
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_BODY:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "The video is larger than 50 MB. Please pick a shorter or smaller video.")

    shop = _own_shop(db, user)
    checked_offer = _check_offer(db, shop, offer_id)
    checked_products = _check_products(db, shop, _parse_ids(product_ids))

    path = await media.save_upload(video)
    try:
        media.check_upload(path)
    except BaseException:
        path.unlink(missing_ok=True)
        raise

    reel = Reel(shop_id=shop.id, caption=(caption or "").strip() or None, offer_id=checked_offer, status="processing")
    _set_products(reel, checked_products)
    db.add(reel)
    db.commit()
    background.add_task(process_reel, reel.id, path)
    return _one(db, _own_reel(db, user, reel.id))


@router.get("/reels/{reel_id}", response_model=ReelOut)
def get_reel(reel_id: int, user: ShopkeeperUser, db: DbSession) -> ReelOut:
    return _one(db, _own_reel(db, user, reel_id))


@router.patch("/reels/{reel_id}", response_model=ReelOut)
def update_reel(reel_id: int, data: ReelUpdate, user: ShopkeeperUser, db: DbSession) -> ReelOut:
    reel = _own_reel(db, user, reel_id)
    sent = data.model_fields_set
    if "caption" in sent:
        reel.caption = data.caption or None
    if "offer_id" in sent:
        reel.offer_id = _check_offer(db, reel.shop, data.offer_id, current=reel.offer_id)
    if "product_ids" in sent:
        _set_products(reel, _check_products(db, reel.shop, data.product_ids or []))
    db.commit()
    db.expire_all()
    return _one(db, _own_reel(db, user, reel_id))


@router.delete("/reels/{reel_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reel(reel_id: int, user: ShopkeeperUser, db: DbSession) -> Response:
    reel = _own_reel(db, user, reel_id)
    files = (reel.video_file, reel.thumbnail_file)
    db.delete(reel)
    db.commit()
    media.delete_files(*files)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Comments on the shop's own reels ----------

def _own_comment(db: Session, reel: Reel, comment_id: int) -> ReelComment:
    comment = db.get(ReelComment, comment_id)
    if comment is None or comment.reel_id != reel.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Comment not found")
    return comment


@router.get("/reels/{reel_id}/comments", response_model=list[CommentOut])
def reel_comments(reel_id: int, user: ShopkeeperUser, db: DbSession) -> list[CommentOut]:
    reel = _own_reel(db, user, reel_id)
    return comments_for(db, reel, user)


@router.post("/reels/{reel_id}/comments/{comment_id}/replies", response_model=CommentOut,
             status_code=status.HTTP_201_CREATED)
def reply_to_comment(reel_id: int, comment_id: int, data: CommentIn, user: ShopkeeperUser, db: DbSession) -> CommentOut:
    reel = _own_reel(db, user, reel_id)
    parent = _own_comment(db, reel, comment_id)
    # One level of replies: answering a reply attaches to its top-level comment.
    root_id = parent.parent_id or parent.id
    reply = add_comment(db, reel, user, data.body, parent_id=root_id)
    return CommentOut(id=reply.id, body=reply.body, created_at=reply.created_at, author_name=reel.shop.name,
                      is_shop=True, is_mine=True)


@router.delete("/reels/{reel_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_comment(reel_id: int, comment_id: int, user: ShopkeeperUser, db: DbSession) -> Response:
    reel = _own_reel(db, user, reel_id)
    delete_comment(db, reel, _own_comment(db, reel, comment_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
