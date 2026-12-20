# Tasks: Reels (spec 012)

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/reels-api.md](contracts/reels-api.md)

## Phase 1: Setup

- [x] T001 Add `python-multipart` and `imageio-ffmpeg` to backend/pyproject.toml (`uv add`)
- [x] T002 Add `MEDIA_DIR` setting (default `backend/media`) in backend/app/core/config.py and `.env.example`; git-ignore `backend/media/`

## Phase 2: Foundation (blocks all stories)

- [x] T003 Models in backend/app/models/reel.py: Reel (status, files, counters, hidden), ReelProduct, ReelLike, ReelView, ReelComment, ReelReport; export in models/__init__.py
- [x] T004 Alembic migration: rename video_url/thumbnail_url → video_file/thumbnail_file, add columns and new tables, existing rows → live
- [x] T005 backend/app/reels/media.py: save upload with 50 MB cap + magic bytes, probe, compress, thumbnail, delete files
- [x] T006 backend/app/reels/serialize.py + backend/app/schemas/reels.py: ReelOut / CommentOut / report shapes
- [x] T007 backend/app/api/routes/reels_media.py: video + thumbnail with Range and visibility check

## Phase 3: US1 Shopkeeper uploads a reel (P1)

- [x] T008 [US1] backend/app/api/routes/reels_shopkeeper.py: options, upload (202 + background processing), list, get, patch, delete
- [x] T009 [US1] Tests: upload ok → live, too big, not a video, too long, foreign offer/product, ended offer, edit, delete removes files
- [x] T010 [P] [US1] frontend: types + `components/reels/reel-form.tsx` (upload with progress), `shopkeeper-reels.tsx`; pages `/shopkeeper/reels`, `/new`, `/[id]`

## Phase 4: US2 Customer feed (P1)

- [x] T011 [US2] backend/app/reels/feed.py + reels_customer.py feed and single reel; shop reels endpoint uses the same visibility rules
- [x] T012 [US2] Tests: distance-band order, no location newest, category filter, hidden/processing/inactive never shown, ended offer hidden
- [x] T013 [P] [US2] frontend `components/reels/reel-feed.tsx` (feed, slide player, side actions) full-screen snap feed, autoplay muted, reduced motion; page `/customer/reels`; shop page and customer home link into it

## Phase 5: US3 Like, save, share, comments (P2)

- [x] T014 [US3] Customer like/save/view/share/comments endpoints
- [x] T015 [US3] Tests: like once, unlike, view unique, comment limits, delete own only
- [x] T016 [P] [US3] frontend actions in `reel-feed.tsx`, `comments-sheet.tsx`, share sheet / copy link

## Phase 6: US4 Reports (P2)

- [x] T017 [US4] Customer report endpoint; backend/app/api/routes/reels_admin.py queue, hide, restore, dismiss
- [x] T018 [US4] Tests: report once, admin only, hide removes from feed, restore, dismiss, no auto-hide
- [x] T019 [P] [US4] frontend `report-dialog.tsx`, `admin-reports.tsx`, page `/admin/reports`, nav item

## Phase 7: US5 Shopkeeper comments + insights (P3)

- [x] T020 [US5] Shopkeeper comment list / reply / delete endpoints; dashboard totals add comments and shares
- [x] T021 [US5] Tests: reply marked shop, cannot touch other shop's comments
- [x] T022 [P] [US5] frontend comments management on `/shopkeeper/reels/[id]`, insights counts

## Phase 8: US6 Demo reels (P3)

- [x] T023 [US6] backend/scripts/demo_videos.py (ffmpeg lavfi), seed points ≥ 24 reels at demo files, products, comments, likes; seed main generates files
- [x] T024 [US6] Seed test still repeatable; reels count ≥ 20 across ≥ 10 shops

## Phase 9: Polish

- [x] T025 Nav: enable Reels for customer/shopkeeper, Reports for admin
- [x] T026 Run `uv run pytest`, `npx tsc --noEmit`, `npm run lint`, `npm run build`
- [x] T027 Update specs/README.md roadmap, README, docs/SETUP.md (media folder, ffmpeg bundled)
