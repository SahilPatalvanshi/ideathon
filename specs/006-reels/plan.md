# Implementation Plan: Reels

**Branch**: `012-reels` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

## Summary

Shopkeepers upload short videos (≤ 90 s, ≤ 50 MB) that our own backend checks, compresses to a
phone-friendly MP4 (≤ 720 px wide portrait, H.264 + AAC, fast-start) and gives a JPEG cover, using
an ffmpeg binary that ships inside a Python package (no system install, no cloud). Files live in a
git-ignored `backend/media/` folder (`MEDIA_DIR` in `.env`) and are streamed by FastAPI with HTTP
Range support, only to logged-in users and only when the caller may see the reel. Customers get a
full-screen vertical swipe feed (nearest shops first, then newest) with like, save, share, comments
and report. Shopkeepers attach one live offer and up to 5 catalog products, reply to and delete
comments, and see per-reel insights. Admins get a Reports queue to hide, restore or dismiss. The
seed generates 24+ demo videos locally with ffmpeg.

## Technical Context

**Language/Version**: Python 3.12 (backend), TypeScript 5 / React 19 (frontend)
**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic, **python-multipart** (file uploads),
**imageio-ffmpeg** (bundled ffmpeg binary); Next.js 16, Tailwind 4, shadcn/ui, lucide-react
**Storage**: PostgreSQL 17 (rows); local disk `MEDIA_DIR` (video + cover files)
**Testing**: pytest against the test database (ffmpeg-dependent tests generate a 2-second clip)
**Target Platform**: Windows dev laptop backend; phone browsers (Chrome Android, Safari iOS)
**Project Type**: web application (backend + frontend)
**Performance Goals**: reel live < 1 min after upload for a 60 s clip; playback starts < 2 s on Wi-Fi
**Constraints**: no outside media service; only logged-in users fetch media; mobile-first
**Scale/Scope**: demo scale (≈ 100 shops, a few hundred reels); feed sorting in Python is fine

## Constitution Check

| Principle | How this plan complies |
|---|---|
| I. Two sides, three roles | Shopkeeper routes `/api/shopkeeper/reels*`, customer `/api/customer/reels*`, admin `/api/admin/reports*`, pages under each role's area |
| II. Security on the server | Every route uses `require_roles`; ownership checked per reel/comment/product/offer; media served only after the same visibility check; uploads validated by content (magic bytes + ffmpeg probe), size capped while streaming |
| III. Fresh information only | Attached offer shown only while `start_date <= today <= end_date`; offer must be live when attached |
| IV. Tested before merged | New `tests/test_reels.py` covers roles, ownership, limits, visibility, likes/views uniqueness, comments, reports |
| V. Mobile-first, accessible | Feed designed at 375 px, 44 px buttons with labels, captions as text, muted autoplay, reduced-motion disables autoplay, light/dark |
| VI. Simple and local first | No queue/worker: FastAPI `BackgroundTasks` runs ffmpeg in a thread; no CDN; offset pagination |

**Result**: PASS (no violations).

## Project Structure

```text
backend/
├── app/
│   ├── models/reel.py            # Reel (moved + extended), ReelProduct, ReelLike, ReelView, ReelComment, ReelReport
│   ├── reels/media.py            # paths, upload streaming, ffmpeg probe/compress/thumbnail, delete files
│   ├── reels/serialize.py        # Reel → ReelOut for each audience
│   ├── reels/feed.py             # distance bands + ordering
│   ├── schemas/reels.py          # request/response models
│   └── api/routes/
│       ├── reels_shopkeeper.py   # upload, list, edit, delete, comments reply/delete
│       ├── reels_customer.py     # feed, single reel, like/save/view/share, comments, report
│       ├── reels_admin.py        # reports queue, hide/restore/dismiss
│       └── reels_media.py        # GET video / thumbnail with Range
├── alembic/versions/…_reels_v2.py
├── scripts/demo_videos.py        # generates demo clips with ffmpeg
└── tests/test_reels.py
frontend/src/
├── app/customer/reels/page.tsx
├── app/shopkeeper/reels/page.tsx, new/page.tsx, [id]/page.tsx
├── app/admin/reports/page.tsx
└── components/reels/  (reel-feed, reel-player, reel-actions, comments-sheet, report-dialog,
                        reel-form, shopkeeper-reels, admin-reports, reel-grid)
```

**Structure Decision**: extend the existing backend/frontend split; reel code gets its own
`app/reels/` package and route modules like offers and catalog did.

## Phase 0 / Phase 1 outputs

- [research.md](research.md): ffmpeg choice, Range streaming, upload validation, feed ordering, background processing
- [data-model.md](data-model.md): tables, constraints, state transitions
- [contracts/reels-api.md](contracts/reels-api.md): every endpoint
- [quickstart.md](quickstart.md): how to run and check it

## Complexity Tracking

None.
