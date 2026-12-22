"""Shop photo, shop cover and offer image uploads, kept in Postgres (app/images.py)."""

from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import select

from app import images
from app.api.deps import DbSession, ShopkeeperUser
from app.models import StoredImage

router = APIRouter(tags=["images"])


class ImageOut(BaseModel):
    url: str


@router.post("/shopkeeper/images", response_model=ImageOut, status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: Annotated[UploadFile, File(description="JPEG, PNG or WebP, at most 8 MB")],
    kind: Annotated[Literal["shop_logo", "shop_cover", "offer"], Form()],
    user: ShopkeeperUser,
    db: DbSession,
) -> ImageOut:
    """Store one photo and return its URL, to put in the shop's logo_url / cover_url or the offer's
    image_url on save. A photo that is never saved stays unused; replacing one deletes the old row."""
    try:
        url = await images.save_image(db, file, user.id, kind)
    except images.PhotoError as exc:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            [{"type": "value_error", "loc": ["body", "file"], "msg": str(exc), "input": None}],
        ) from exc
    return ImageOut(url=url)


# Public, like product photos: <img> tags, the mobile app and shared pages load them without headers.
@router.get("/images/{name}")
def get_image(name: str, db: DbSession) -> Response:
    image_id = images.image_id(name)
    row = db.scalar(select(StoredImage).where(StoredImage.id == image_id)) if image_id else None
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo")
    # Ids are random and never reused, so the photo can be cached for good.
    return Response(row.data, media_type=row.content_type,
                    headers={"Cache-Control": "public, max-age=31536000, immutable"})
