"""A shopkeeper's own shop and its catalog of products or services (spec 005, contracts/api.md).

Everything here works only on the signed-in shopkeeper's shop. Another shopkeeper's item looks
exactly like a missing one (404), so ids don't leak.
"""

import logging
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from app import images
from app.api.deps import DbSession, ShopkeeperUser
from app.catalog import photos
from app.catalog.items import item_out
from app.catalog.search import match
from app.catalog.tags import TagGeneratorError, generate_tags
from app.core.config import get_settings
from app.catalog.service_area import SERVICE_AREA_MESSAGE, in_service_area
from app.models import CatalogItem, Category, Shop, User
from app.schemas import ShopOut
from app.schemas.catalog import (
    CatalogItemIn,
    CatalogItemOut,
    CatalogItemUpdateIn,
    CatalogPhotoOut,
    GenerateTagsIn,
    GenerateTagsOut,
    MyShop,
    ShopIn,
    ShopUpdateIn,
    check_mrp,
)

router = APIRouter(prefix="/shopkeeper", tags=["my shop"])
# Product photos are public, like the links shopkeepers could already paste: <img> tags, the
# mobile app and shared product pages load them without extra headers.
photos_router = APIRouter(prefix="/catalog-photos", tags=["my shop"])
log = logging.getLogger(__name__)

_no_shop = HTTPException(status.HTTP_404_NOT_FOUND, "You haven't set up your shop yet")


def _invalid(loc: list[str | int], msg: str) -> HTTPException:
    """A 422 shaped like FastAPI's own, so the form can show it next to the field."""
    return HTTPException(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        [{"type": "value_error", "loc": ["body", *loc], "msg": msg, "input": None}],
    )


def _my_shop(db: DbSession, user: User) -> Shop | None:
    return db.scalar(select(Shop).where(Shop.owner_id == user.id).options(joinedload(Shop.category)))


def _out(db: DbSession, shop: Shop) -> MyShop:
    count = db.scalar(select(func.count(CatalogItem.id)).where(CatalogItem.shop_id == shop.id)) or 0
    return MyShop(
        **ShopOut.model_validate(shop).model_dump(),
        latitude=shop.latitude,
        longitude=shop.longitude,
        item_count=count,
    )


def _check_category(db: DbSession, category_id: int) -> Category:
    category = db.get(Category, category_id)
    if category is None:
        raise _invalid(["category_id"], "Pick one of the categories")
    return category


def _check_location(latitude: float, longitude: float) -> None:
    if not in_service_area(latitude, longitude):
        raise _invalid(["latitude"], SERVICE_AREA_MESSAGE)


# ---------- Shop ----------

@router.get("/shop", response_model=MyShop)
def get_my_shop(user: ShopkeeperUser, db: DbSession) -> MyShop:
    shop = _my_shop(db, user)
    if shop is None:
        raise _no_shop
    return _out(db, shop)


@router.post("/shop", response_model=MyShop, status_code=status.HTTP_201_CREATED)
def create_my_shop(body: ShopIn, user: ShopkeeperUser, db: DbSession) -> MyShop:
    if _my_shop(db, user) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already have a shop. Edit it instead.")
    _check_category(db, body.category_id)
    _check_location(body.latitude, body.longitude)
    shop = Shop(owner_id=user.id, **body.model_dump())
    db.add(shop)
    db.commit()
    return _out(db, _my_shop(db, user))  # type: ignore[arg-type]


@router.patch("/shop", response_model=MyShop)
def update_my_shop(body: ShopUpdateIn, user: ShopkeeperUser, db: DbSession) -> MyShop:
    shop = _my_shop(db, user)
    if shop is None:
        raise _no_shop
    changes = body.model_dump(exclude_unset=True)
    for required in ("name", "category_id", "area", "address", "latitude", "longitude"):
        if required in changes and changes[required] is None:
            raise _invalid([required], "This field can't be empty")
    if "category_id" in changes:
        _check_category(db, changes["category_id"])
    if "latitude" in changes:
        _check_location(changes["latitude"], changes["longitude"])
        if (changes["latitude"], changes["longitude"]) != (shop.latitude, shop.longitude):
            shop.google_maps_url = None  # an old Maps link would point at the old spot
    old_photos = [shop.logo_url, shop.cover_url]
    for key, value in changes.items():
        setattr(shop, key, value)
    images.delete_unused(db, user.id, old_photos, [shop.logo_url, shop.cover_url])
    db.commit()
    db.refresh(shop)
    return _out(db, shop)


# ---------- Catalog ----------

def _shop_id_or_404(db: DbSession, user: User) -> int:
    shop_id = db.scalar(select(Shop.id).where(Shop.owner_id == user.id))
    if shop_id is None:
        raise _no_shop
    return shop_id


def _item_or_404(db: DbSession, user: User, item_id: int) -> CatalogItem:
    item = db.scalar(
        select(CatalogItem).join(Shop).where(CatalogItem.id == item_id, Shop.owner_id == user.id)
    )
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not found")
    return item


@router.get("/catalog", response_model=list[CatalogItemOut])
def list_my_catalog(
    user: ShopkeeperUser,
    db: DbSession,
    q: Annotated[str | None, Query(min_length=2, max_length=60, description="Search by name, description or tags")] = None,
) -> list[CatalogItemOut]:
    shop_id = _shop_id_or_404(db, user)
    query = select(CatalogItem).where(CatalogItem.shop_id == shop_id)
    if q and q.strip():
        where, score = match(q)
        query = query.where(where).order_by(score.desc(), CatalogItem.position, CatalogItem.id)
    else:
        query = query.order_by(CatalogItem.position, CatalogItem.id)
    return [item_out(i) for i in db.scalars(query)]


@router.post("/catalog/generate-tags", response_model=GenerateTagsOut)
def generate_item_tags(body: GenerateTagsIn, user: ShopkeeperUser, db: DbSession) -> GenerateTagsOut:
    """Suggest search tags in five languages from the local tag model (spec 008). Saves nothing."""
    shop = _my_shop(db, user)
    if shop is None:
        raise _no_shop
    category = shop.category.name if shop.category else "General"
    try:
        tags = generate_tags(body.name, category, body.description)
    except TagGeneratorError as exc:
        log.warning("Tag generation failed for %r: %s", body.name, exc)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Couldn't make tags right now. Try again in a minute, or type your own tags below.",
        ) from exc
    return GenerateTagsOut(tags=tags, model=get_settings().tag_model)  # type: ignore[arg-type]


@router.post("/catalog", response_model=CatalogItemOut, status_code=status.HTTP_201_CREATED)
def create_catalog_item(body: CatalogItemIn, user: ShopkeeperUser, db: DbSession) -> CatalogItemOut:
    shop_id = _shop_id_or_404(db, user)
    last = db.scalar(select(func.max(CatalogItem.position)).where(CatalogItem.shop_id == shop_id))
    data = body.model_dump()
    item = CatalogItem(shop_id=shop_id, position=(last or 0) + 1, **data)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item_out(item)


@router.post("/catalog/photos", response_model=CatalogPhotoOut, status_code=status.HTTP_201_CREATED)
async def upload_catalog_photo(
    file: Annotated[UploadFile, File(description="JPEG, PNG or WebP, at most 8 MB")],
    user: ShopkeeperUser,
    db: DbSession,
) -> CatalogPhotoOut:
    """Store one product photo and return its URL, to put in the item's image_urls on save."""
    _shop_id_or_404(db, user)
    try:
        url = await photos.save_photo(file)
    except photos.PhotoError as exc:
        raise _invalid(["file"], str(exc)) from exc
    return CatalogPhotoOut(url=url)


@photos_router.get("/{name}")
def catalog_photo(name: str) -> FileResponse:
    path = photos.photo_path(name)
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo")
    # Names are random and never reused, so the file can be cached for good.
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=31536000, immutable"})


@router.get("/catalog/{item_id}", response_model=CatalogItemOut)
def get_catalog_item(item_id: int, user: ShopkeeperUser, db: DbSession) -> CatalogItemOut:
    """One of my items, for the edit page (spec 009 US9)."""
    return item_out(_item_or_404(db, user, item_id))


@router.patch("/catalog/{item_id}", response_model=CatalogItemOut)
def update_catalog_item(
    item_id: int, body: CatalogItemUpdateIn, user: ShopkeeperUser, db: DbSession
) -> CatalogItemOut:
    item = _item_or_404(db, user, item_id)
    changes = body.model_dump(exclude_unset=True)
    if "name" in changes and changes["name"] is None:
        raise _invalid(["name"], "Give the item a name")

    price_type = changes.get("price_type") or item.price_type
    price = changes["price"] if "price" in changes else item.price
    if price_type == "on_request":
        price = None
    elif price is None:
        raise _invalid(["price"], "Enter a price, or choose 'Price on request'")
    changes["price_type"], changes["price"] = price_type, price
    mrp = changes["mrp"] if "mrp" in changes else item.mrp
    try:
        changes["mrp"] = check_mrp(price_type, price, mrp)
    except ValueError as exc:
        raise _invalid(["mrp"], str(exc)) from exc

    old_photos = list(item.image_urls or [])
    if "image_urls" in changes:
        changes["image_urls"] = changes["image_urls"] or []
    elif "image_url" in changes:  # an older client that only knows the single photo link
        changes["image_urls"] = [changes["image_url"]] if changes["image_url"] else []
    if "image_urls" in changes:
        changes["image_url"] = changes["image_urls"][0] if changes["image_urls"] else None
    if changes.get("details") is None:
        changes.pop("details", None)
    if "is_visible" in changes and changes["is_visible"] is None:
        changes.pop("is_visible")
    if "tags" in changes and changes["tags"] is None:
        changes.pop("tags")

    for key, value in changes.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    if "image_urls" in changes:
        photos.delete_unused(old_photos, item.image_urls)
    return item_out(item)


@router.delete("/catalog/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_catalog_item(item_id: int, user: ShopkeeperUser, db: DbSession) -> Response:
    item = _item_or_404(db, user, item_id)
    old_photos = list(item.image_urls or [])
    db.delete(item)
    db.commit()
    photos.delete_unused(old_photos)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
