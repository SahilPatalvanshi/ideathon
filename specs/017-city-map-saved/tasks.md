# Tasks: Full-screen city map, saved panel and product photos

- [x] T001 City bounds + nearby `city` mode (backend)
- [x] T002 `saves.item_id` model + migration
- [x] T003 Item save/unsave, `GET /customer/saved`, `is_saved` on catalog and search
- [x] T004 Tests `tests/test_city_map_saved.py`
- [x] T005 Types; `SaveItemButton`; heart on product cards
- [x] T006 Full-screen Nearby with floating filters and side panel (map / saved tabs)
- [x] T007 `/customer/saved` page; enable Saved nav item
- [x] T008 ShopsMap city bounds
- [ ] T009 Product photos (paused by the user on 2026-12-21; nothing downloaded yet)

## Next steps for T009 (photos)

Done so far: `backend/scripts/catalog_photos.py` maps all 116 demo items to 49 photo topics
(`ITEM_TOPIC`), the seed attaches `/catalog/<topic>.jpg` only when that file exists, and the
backend accepts those paths (test `test_items_can_keep_a_demo_photo_path`). Search results are
never downloaded blind: the first automatic try picked unsuitable photos, so they were deleted.

1. List candidates (no downloads; resumes where it stopped, Commons search is often busy):
   `uv run python -m scripts.catalog_photos --candidates` → `scripts/catalog_candidates.json` (git-ignored).
2. Look at each topic's candidates and put the chosen Commons file title in `PICKS` (topic → "File:…").
   Only CC0, public domain, CC BY or CC BY-SA; no people's faces where an object photo works.
3. Download the picks: `uv run python -m scripts.catalog_photos` → `frontend/public/catalog/*.jpg`
   (640x480, ~50–90 KB each, ~3–5 MB in all) plus `scripts/catalog_photos.json` and `CREDITS.md`.
4. Check every photo by eye, re-run the seed (`uv run python -m scripts.seed`), commit the photos and credits.
- [x] T010 Docs, specs/README; tsc, lint, build
