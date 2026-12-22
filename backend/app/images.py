"""Shop photos, shop covers and offer images, stored in Postgres (the `images` table).

Like the other uploads the file is checked by its first bytes (JPEG, PNG or WebP) and re-encoded by
ffmpeg to a fresh JPEG with all metadata (camera, GPS) dropped, scaled down to fit the kind's size.
The JPEG bytes go into the database; /api/images/<id>.jpg serves them.
"""

import logging
import re
import subprocess
import tempfile
import uuid
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models import StoredImage
from app.models.image import ImageKind
from app.reels.media import ffmpeg_exe
from app.users.photos import PhotoError, _is_image

log = logging.getLogger(__name__)

MAX_IMAGE_BYTES = 8 * 1024 * 1024
URL_PREFIX = "/api/images/"
_ID = re.compile(r"[0-9a-f]{32}")
OWN_URL = re.compile(re.escape(URL_PREFIX) + _ID.pattern + r"\.jpg")

# Shop photo: a centred square. Cover and offer image: keep the shape, fit inside the box.
_FILTERS: dict[str, str] = {
    "shop_logo": "crop='min(iw,ih)':'min(iw,ih)',scale=512:512",
    "shop_cover": "scale=w='min(1600,iw)':h='min(900,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
    "offer": "scale=w='min(1200,iw)':h='min(1200,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
}

__all__ = ["OWN_URL", "PhotoError", "delete_unused", "image_id", "save_image"]


def image_id(name: str) -> str | None:
    """The row id in an "<id>.jpg" name, or None for anything that isn't one of ours."""
    stem = name.removesuffix(".jpg")
    return stem if _ID.fullmatch(stem) else None


def _reencode(data: bytes, kind: ImageKind) -> bytes:
    with tempfile.TemporaryDirectory() as tmp:
        source, target = Path(tmp) / "upload", Path(tmp) / "out.jpg"
        source.write_bytes(data)
        try:
            result = subprocess.run(
                [
                    ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                    "-vf", _FILTERS[kind], "-frames:v", "1", "-map_metadata", "-1", "-q:v", "3", str(target),
                ],
                capture_output=True, text=True, timeout=60, check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise PhotoError("That photo took too long to process. Try a smaller one.") from exc
        if result.returncode != 0 or not target.is_file():
            log.warning("Image re-encode failed: %s", result.stderr[-500:])
            raise PhotoError("We couldn't read that photo. Try another one.")
        return target.read_bytes()


async def save_image(db: Session, upload: UploadFile, owner_id: int, kind: ImageKind) -> str:
    """Store a new photo in Postgres and return its URL. Raises PhotoError with a friendly message."""
    data = await upload.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise PhotoError("That photo is over 8 MB. Pick a smaller one.")
    if not _is_image(data[:16]):
        raise PhotoError("That file isn't a JPEG, PNG or WebP photo.")
    jpeg = _reencode(data, kind)
    row = StoredImage(id=uuid.uuid4().hex, owner_id=owner_id, kind=kind, content_type="image/jpeg",
                      size_bytes=len(jpeg), data=jpeg)
    db.add(row)
    db.commit()
    return f"{URL_PREFIX}{row.id}.jpg"


def delete_unused(db: Session, owner_id: int, old: list[str | None], new: list[str | None] | None = None) -> None:
    """Delete this owner's stored photos that were in `old` but are no longer in `new`. Caller commits."""
    keep = set(new or [])
    ids = [
        url.removeprefix(URL_PREFIX).removesuffix(".jpg")
        for url in old
        if url and url not in keep and OWN_URL.fullmatch(url)
    ]
    if ids:
        db.execute(delete(StoredImage).where(StoredImage.id.in_(ids), StoredImage.owner_id == owner_id))
