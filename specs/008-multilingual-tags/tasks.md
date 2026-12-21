# Tasks: Multilingual search tags and fuzzy product search

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

## Phase 1: Setup

- [x] T001 Add `ollama_url`, `tag_model`, `tag_timeout_seconds` to `backend/app/core/config.py` and `.env.example`

## Phase 2: Foundation (blocks all stories)

- [x] T002 Alembic migration: `pg_trgm` extension, `catalog_items.tags` JSONB, `search_text` TEXT, GIN trigram index, backfill `search_text` from name + description
- [x] T003 `CatalogItem.tags` / `.search_text` in `backend/app/models/shop.py` with a before insert/update hook that rebuilds `search_text`
- [x] T004 `backend/app/catalog/tags.py`: `clean_tags()` (script rules, limits), `build_search_text()`
- [x] T005 `TagSet` schema + `tags` on `CatalogItemIn`, `CatalogItemUpdateIn`, `CatalogItemOut` in `backend/app/schemas/catalog.py`; `item_out` returns tags
- [x] T006 Test DB: enable `pg_trgm` before `create_all` in `backend/tests/conftest.py`

## Phase 3: US1 Generate and edit tags (P1)

- [x] T007 [US1] Ollama client `generate_tags(name, category, description)` in `backend/app/catalog/tags.py` (90 s timeout, `TagGeneratorError`)
- [x] T008 [US1] `POST /shopkeeper/catalog/generate-tags` in `backend/app/api/routes/my_shop.py` (503 on failure)
- [x] T009 [P] [US1] Tests: cleaning, wrong-script 422, role checks, fake generator success, generator down → 503 and save still works, tags round-trip
- [x] T010 [US1] `TagEditor` component (Generate button, progress, replace confirm, chips per language, add input) in `frontend/src/components/shopkeeper/tag-editor.tsx`
- [x] T011 [US1] Use `TagEditor` in `catalog-item-form.tsx`; send `tags`; types in `frontend/src/lib/types.ts`

## Phase 4: US2 Customer search (P1)

- [x] T012 [US2] `backend/app/catalog/search.py`: trigram filter + score SQL shared by both roles
- [x] T013 [US2] `GET /customer/search/items` in new `backend/app/api/routes/search.py`, registered in `main.py`
- [x] T014 [P] [US2] Tests: tag hit, typo hit, Devanagari/Gujarati hit, hidden/inactive excluded, distance order, short query 422
- [x] T015 [US2] Customer search page `frontend/src/app/customer/search/page.tsx` + `components/customer/item-search.tsx`; Search link in customer navigation

## Phase 5: US3 Shopkeeper catalog search (P2)

- [x] T016 [US3] `?q=` on `GET /shopkeeper/catalog` + test
- [x] T017 [US3] Search box in `frontend/src/components/shopkeeper/catalog-manager.tsx`

## Phase 6: Demo data and polish

- [x] T018 `backend/scripts/generate_demo_tags.py` → `backend/scripts/demo_tags.json`; seed applies them
- [x] T019 Docs: README, `docs/SETUP.md` (Ollama optional step), `specs/README.md` row 008
- [x] T020 Checks: `uv run pytest`, `npx tsc --noEmit`, `npm run lint`, `npm run build`; manual quickstart run
