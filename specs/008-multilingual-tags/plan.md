# Implementation Plan: Multilingual search tags and fuzzy product search

**Branch**: `014-multilingual-tags` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

## Summary

Shopkeepers tap **Generate tags** in the product/service form. The backend sends the item name,
shop category and description to the fine-tuned `shop-tags-v2` model in a local Ollama, cleans the
JSON it returns (five language groups) and hands it back as suggestions. The shopkeeper edits the
chips and saves; tags are stored on the catalog item as JSONB. A plain `search_text` column
(name + description + all tags, lower-case) is kept up to date on every save and indexed with
PostgreSQL `pg_trgm`, so customers and shopkeepers get typo-tolerant search in Latin, Devanagari
and Gujarati script without calling the model at search time.

## Technical Context

**Language/Version**: Python 3.12 (backend), TypeScript / React 19 (frontend)

**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic; Next.js 16, shadcn/ui. No new packages:
the Ollama call uses the standard library (`urllib.request`).

**Storage**: PostgreSQL 17 with the `pg_trgm` extension (trusted, enabled by the app user who owns the database)

**Testing**: pytest against the test database; the Ollama call is replaced with a fake in tests

**Target Platform**: The same Windows computer runs Postgres, FastAPI and Ollama; phones open the web app

**Project Type**: Web app (FastAPI backend + Next.js frontend)

**Performance Goals**: Search < 1 s on demo data (~350 items); tag generation 20-40 s on CPU

**Constraints**: Next.js `/api` proxy timeout is 120 s, so the Ollama call times out at 90 s;
generation must never block saving an item

**Scale/Scope**: 80 demo shops, ~350 items; the design holds for tens of thousands of items thanks to the trigram index

## Constitution Check

| Principle | Check |
|---|---|
| I. Two sides, three roles | Generate tags + own-catalog search under `/api/shopkeeper/*`; item search under `/api/customer/*` ✅ |
| II. Security on the server | `require_roles` on every new route; tags only changed through the owner's item routes ✅ |
| III. Fresh information | Search only shows visible items of active shop owners; no offer data cached ✅ |
| IV. Tested | New `tests/test_tags_search.py` covers cleaning, roles, generator failure and search ✅ |
| V. Mobile-first UI | Chips are 44px touch targets, labelled inputs, progress text announced with `aria-live` ✅ |
| VI. Simple and local first | ⚠️ Adds AI. Justified below |

## Complexity Tracking

| Exception | Why needed | Simpler alternative rejected because |
|---|---|---|
| AI (local LLM) before the MVP is complete (principle VI) | The user asked for it; local-language search is the core of "find the right product at a nearby shop" for Gujarat customers | Hand-written synonym lists only cover the ~300 types in the lexicon; the fine-tuned model generalises to new names. The AI stays optional: it runs locally (no cloud, no cost), only on a button tap, and search works without it |

## Project Structure

### Documentation (this feature)

```text
specs/008-multilingual-tags/
├── plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
backend/
├── alembic/versions/2026_12_20_..._catalog_item_tags.py   # tags, search_text, pg_trgm, GIN index
├── app/catalog/tags.py          # TagSet cleaning, search_text builder, Ollama client
├── app/catalog/search.py        # trigram match + ranking shared by both roles
├── app/models/shop.py           # CatalogItem.tags, .search_text (+ before save hook)
├── app/schemas/catalog.py       # TagSet, tags on item in/out, search result schemas
├── app/api/routes/my_shop.py    # POST /shopkeeper/catalog/generate-tags, ?q= on GET /catalog
├── app/api/routes/search.py     # GET /customer/search/items
├── scripts/generate_demo_tags.py, scripts/demo_tags.json   # tags for the seed, made once
└── tests/test_tags_search.py
frontend/src/
├── components/shopkeeper/tag-editor.tsx       # Generate button + editable chips per language
├── components/shopkeeper/catalog-item-form.tsx (uses TagEditor)
├── components/shopkeeper/catalog-manager.tsx  (search box)
├── components/customer/item-search.tsx + app/customer/search/page.tsx
└── lib/types.ts
```

**Structure Decision**: Follow the existing backend `app/catalog/*` helpers + `routes/*` split and
the frontend `components/<role>/*` split.
