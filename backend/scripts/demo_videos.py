"""Make the demo reel videos on this computer with the bundled ffmpeg (spec 012 US6).

No downloads: each clip is a moving colour gradient with the shop name, caption and offer drawn on
it, plus a soft tone. Files go to MEDIA_DIR/reels as demo-<key>.mp4 / .jpg and are skipped when
they already exist, so running the seed again creates nothing new.

Run on its own:  uv run python -m scripts.demo_videos
"""

import subprocess
import tempfile
import textwrap
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import Reel
from app.reels import media

SECONDS = 12
PALETTES = [
    ("0x4f46e5", "0xec4899", "0xf59e0b"),  # brand indigo → pink → amber
    ("0x0ea5e9", "0x6366f1", "0xa855f7"),
    ("0x10b981", "0x0ea5e9", "0x312e81"),
    ("0xf43f5e", "0xf97316", "0xfacc15"),
    ("0x7c3aed", "0xdb2777", "0x1e1b4b"),
    ("0x14b8a6", "0x84cc16", "0x0f766e"),
]
FONT_CANDIDATES = [
    Path("C:/Windows/Fonts/arialbd.ttf"),
    Path("C:/Windows/Fonts/segoeuib.ttf"),
    Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
]


@dataclass
class DemoClip:
    base: str  # file name without extension, e.g. demo-shopkeeper1-1
    shop: str
    caption: str
    offer: str | None
    palette: int


def _font() -> str | None:
    for path in FONT_CANDIDATES:
        if path.is_file():
            # ffmpeg filter syntax: escape the drive colon, forward slashes only.
            return str(path).replace("\\", "/").replace(":", "\\:")
    return None


def _ascii(text: str) -> str:
    return text.replace("₹", "Rs.").replace("’", "'").encode("ascii", "ignore").decode()


def _text_filters(clip: DemoClip, folder: Path) -> list[str]:
    font = _font()
    if font is None:
        return []  # no font on this machine: plain animated clip, the app shows the caption anyway
    blocks = [
        (clip.shop.upper(), 54, "h*0.16", "white"),
        ("\n".join(textwrap.wrap(_ascii(clip.caption), 22)[:4]), 58, "h*0.40", "white"),
    ]
    if clip.offer:
        blocks.append(("\n".join(textwrap.wrap(_ascii(clip.offer), 24)[:2]), 46, "h*0.72", "0xfde047"))
    filters = []
    for n, (text, size, y, color) in enumerate(blocks):
        # Text goes through a file (and expansion=none) so quotes, colons and % need no escaping.
        text_file = folder / f"{clip.base}-{n}.txt"
        text_file.write_text(text, encoding="utf-8")
        path = str(text_file).replace("\\", "/").replace(":", "\\:")
        filters.append(
            f"drawtext=fontfile='{font}':textfile='{path}':expansion=none:fontsize={size}:fontcolor={color}:line_spacing=12"
            f":x=(w-text_w)/2:y={y}:box=1:boxcolor=black@0.35:boxborderw=24"
            f":alpha='min(1,t/0.8)'"
        )
    return filters


def make_clip(clip: DemoClip) -> bool:
    """Create the clip and its cover unless both already exist. Returns True when files were made."""
    folder = media.reels_dir()
    video, cover = folder / f"{clip.base}.mp4", folder / f"{clip.base}.jpg"
    if video.is_file() and cover.is_file():
        return False
    c0, c1, c2 = PALETTES[clip.palette % len(PALETTES)]
    with tempfile.TemporaryDirectory() as tmp:
        moving_box = (
            "drawbox=x='(w-200)/2+sin(t*1.6)*220':y='h*0.58+cos(t*1.1)*60':w=200:h=200"
            ":color=white@0.18:t=fill"
        )
        vf = ",".join([moving_box, *_text_filters(clip, Path(tmp))])
        subprocess.run(
            [
                media.ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y",
                "-f", "lavfi", "-i", f"gradients=s=720x1280:d={SECONDS}:speed=0.025:n=3:c0={c0}:c1={c1}:c2={c2}:r=24",
                "-f", "lavfi", "-i", f"sine=f={196 + 40 * (clip.palette % 5)}:d={SECONDS},volume=0.08",
                "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "64k", "-shortest", "-movflags", "+faststart", str(video),
            ],
            check=True, capture_output=True,
        )
    media.make_thumbnail(video, cover, SECONDS)
    return True


def demo_clips(db: Session) -> list[DemoClip]:
    reels = db.scalars(
        select(Reel).where(Reel.video_file.like("demo-%")).options(joinedload(Reel.shop), joinedload(Reel.offer))
        .order_by(Reel.id)
    ).all()
    return [
        DemoClip(base=r.video_file.removesuffix(".mp4"), shop=r.shop.name, caption=r.caption or "",
                 offer=r.offer.title if r.offer else None, palette=n)
        for n, r in enumerate(reels)
    ]


def generate(db: Session) -> int:
    made = 0
    clips = demo_clips(db)
    for n, clip in enumerate(clips, start=1):
        try:
            if make_clip(clip):
                made += 1
                print(f"  demo reel {n}/{len(clips)}: {clip.base}")
        except subprocess.CalledProcessError as e:
            error = (e.stderr or b"").decode(errors="replace").strip().splitlines()
            print(f"  could not make {clip.base}: {error[0] if error else e}")
    return made


def main() -> None:
    from app.db import SessionLocal

    with SessionLocal() as db:
        made = generate(db)
    print(f"Demo reel videos: {made} made, stored in {media.reels_dir()}")


if __name__ == "__main__":
    main()
