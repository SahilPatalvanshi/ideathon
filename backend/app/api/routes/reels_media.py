"""Reel video and cover files, streamed from our own server (spec 006 FR-014).

Only logged-in users get media, and only for reels they may see: customers live reels of active
shops; the shop's owner and admins any reel. FileResponse answers HTTP Range requests (206), so
phones can start playing early and seek.
"""

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.api.deps import CurrentUser, DbSession
from app.models import Reel, Role, Shop
from app.reels import media

router = APIRouter(prefix="/reels", tags=["reels (media)"])

_missing = HTTPException(status.HTTP_404_NOT_FOUND, "Video unavailable")


def _allowed_reel(db: DbSession, user, reel_id: int) -> Reel:
    reel = db.scalar(select(Reel).where(Reel.id == reel_id).options(joinedload(Reel.shop).joinedload(Shop.owner)))
    if reel is None:
        raise _missing
    if user.role == Role.ADMIN or reel.shop.owner_id == user.id:
        return reel
    if user.role == Role.CUSTOMER and reel.status == "live" and reel.shop.owner.is_active:
        return reel
    raise _missing


def _file(name: str | None, media_type: str) -> FileResponse:
    path = media.media_path(name)
    if path is None:
        raise _missing
    return FileResponse(path, media_type=media_type, headers={"Cache-Control": "private, max-age=86400"})


@router.get("/{reel_id}/video")
def reel_video(reel_id: int, user: CurrentUser, db: DbSession) -> FileResponse:
    return _file(_allowed_reel(db, user, reel_id).video_file, "video/mp4")


@router.get("/{reel_id}/thumbnail")
def reel_thumbnail(reel_id: int, user: CurrentUser, db: DbSession) -> FileResponse:
    return _file(_allowed_reel(db, user, reel_id).thumbnail_file, "image/jpeg")
