# Research: Reels

## 1. Video processing on our own server

- **Decision**: `imageio-ffmpeg` Python package; `get_ffmpeg_exe()` returns a bundled static ffmpeg.
  Probe with `ffmpeg -i` (parse `Duration:` and `Video:` lines), compress with
  `libx264 -preset veryfast -crf 28`, scale to fit 720×1280 keeping aspect, `aac 96k`,
  `-movflags +faststart`; cover = one frame at 1 s (or 0 s for short clips) scaled to 480 px wide JPEG.
- **Rationale**: no separate install on any team laptop (`uv sync` brings it), works offline, same on Windows/Mac/Linux.
- **Alternatives**: system ffmpeg via winget (extra setup step on every machine); Cloudinary (user said no); browser-side compression (slow on phones, untrusted).

## 2. Background processing

- **Decision**: FastAPI `BackgroundTasks`; reel row created with status `processing`, a new DB session in the task sets `live` or `failed` (+ short error).
- **Rationale**: simplest thing that keeps the upload request fast; demo scale. On server start, any reel left `processing` for > 10 minutes is marked `failed`.
- **Alternatives**: Celery/RQ (needs Redis, against principle VI).

## 3. Upload validation and size cap

- **Decision**: stream `UploadFile` to `MEDIA_DIR/tmp/<uuid>` in 1 MB chunks and stop at 50 MB (413). Accept only if the first bytes are an ISO-BMFF `ftyp` box (MP4/MOV) or the EBML header `1A 45 DF A3` (WebM), then ffmpeg must find a video stream and a duration ≤ 90.5 s. Uploads go through the Next.js rewrite; the proxy matcher excludes `/api`, so no proxy body limit applies.
- **Alternatives**: trusting `Content-Type` / extension (spoofable).

## 4. Serving with Range

- **Decision**: `GET /api/reels/{id}/video` and `/thumbnail` return Starlette `FileResponse` (Starlette 1.x answers `Range` with 206), `Cache-Control: private, max-age=86400`. File names are random UUIDs, never user input, so no path traversal.
- **Rationale**: phones (especially iOS Safari) require Range to play and seek MP4.

## 5. Feed ordering

- **Decision**: with a location, distance bands 0–2 km, 2–5 km, 5–10 km, 10+ km; inside a band newest first. Without location: newest first. Offset pagination (`offset`, `limit` ≤ 20). Computed in Python over live reels of active shops (demo scale).
- **Alternatives**: pure distance sort (a far-away new reel would never show); PostGIS (extra extension, not needed yet).

## 6. Counters

- **Decision**: keep `views`, `likes`, `comments_count`, `shares` as integer columns updated in the same transaction as the `reel_likes` / `reel_views` / `reel_comments` insert or delete (`INSERT … ON CONFLICT DO NOTHING` decides whether to bump). Demo seed can set large counts without fake rows.

## 7. Demo videos

- **Decision**: `scripts/demo_videos.py` uses ffmpeg's `lavfi` sources (`gradients`/`color` + `drawtext`-free shapes via `testsrc2`-style patterns and moving boxes) with a sine tone, 8–15 s, 720×1280, written straight into `MEDIA_DIR/reels/demo-<n>.mp4` + `.jpg`. Skips files that exist, so seeding twice creates nothing new. The seed itself only points reels at these names; `python -m scripts.seed` calls the generator after the DB seed (tests call `seed()` only, so they stay fast).
- **Note**: `drawtext` needs a font file and fontconfig, which the bundled Windows build may lack, so captions are shown by the app over the video instead of burned in.
