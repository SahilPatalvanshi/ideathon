"""Profile photos for logged-in users only (spec 010 FR-003)."""

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

from app.api.deps import CurrentUser, DbSession
from app.models import User
from app.users.photos import photo_path

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/{user_id}/photo")
def user_photo(user_id: int, _user: CurrentUser, db: DbSession) -> FileResponse:
    owner = db.get(User, user_id)
    path = photo_path(owner.photo_file if owner else None)
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=604800"})
