# ShopNear Constitution

ShopNear (working name) is a local shop discovery web app: **the right product, at the right
nearby shop, with the right offer, in one place.** Shopkeepers promote their own shop, reels and
offers for free; customers find everything without jumping between Google, Instagram and shops.
The full product idea is in [`docs/idea.md`](../../docs/idea.md).

## Core Principles

### I. Two sides, three roles
The product serves **customers** and **shopkeepers**, run by **admins**. Every feature names the
role it is for. Each role has its own area (`/customer`, `/shopkeeper`, `/admin`) and its own API
routes (`/api/customer/*`, `/api/shopkeeper/*`, `/api/admin/*`). A user has exactly one role.

### II. Security is checked on the server (NON-NEGOTIABLE)
- The FastAPI backend checks the role on **every** protected API call with `require_roles(...)`.
  The Next.js proxy only redirects pages for a smooth experience; it is never the security boundary.
- The role is read from the database on each request, so a role change or deactivation applies at once.
- Sessions use short-lived JWT access tokens and rotating refresh tokens in `httpOnly`,
  `SameSite=Lax` cookies. Tokens are never readable by JavaScript or stored in `localStorage`.
- Nobody can sign up as admin. Admins come only from the seed script or from another admin.
- Passwords are hashed with Argon2id. Secrets live only in the git-ignored `.env`.

### III. Fresh information only
Customers must never see stale offers. An offer is active only when
`start_date <= today <= end_date`, computed in queries; expired offers disappear automatically.
A reel's attached offer is hidden from customers once the offer ends.

### IV. Tested before merged
- Every auth or access rule has a backend test (`backend/tests`), run against the separate test
  database, never the main one.
- `uv run pytest`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass before a feature
  is marked done.

### V. Mobile-first, accessible UI
Customers mostly use phones. Pages are designed at 375px first, with a bottom navigation bar on
mobile. Text contrast meets WCAG AA (4.5:1), touch targets are at least 44px, every input has a
visible label, errors appear next to the field, and `prefers-reduced-motion` is respected. Light
and dark mode are both supported. Visual direction: indigo brand band + hot pink accent on a
light lavender-grey page, white rounded cards, Poppins headings and Inter body (spec 005).

### VI. Simple and local first
Build the MVP in [`docs/idea.md`](../../docs/idea.md) and nothing more: no payments, reviews,
orders or messages between people until the MVP works. The one AI feature is the customer's search
assistant (spec 014); it answers only from our own data. Prefer plain, readable code over abstractions.

## Technology & Constraints

| Layer | Choice |
|---|---|
| Database | PostgreSQL 17, created by `database/create-database.ps1` from the root `.env` |
| Backend | Python, FastAPI, SQLAlchemy 2, Alembic migrations, PyJWT, pwdlib (Argon2) |
| Frontend | Next.js 16 (App Router, `proxy.ts`), TypeScript, Tailwind CSS 4, shadcn/ui (Base UI) |
| Config | One `.env` at the repo root, read by the scripts, the backend and the frontend. `.env.example` is committed with `change-me` placeholders |

- The browser talks only to the Next.js origin; `/api/*` is rewritten to FastAPI.
- Schema changes always go through an Alembic migration.

## Development Workflow

1. Describe the feature: `/speckit-specify` → `specs/NNN-feature/spec.md`
2. Plan it: `/speckit-plan` → `plan.md`; then `/speckit-tasks` → `tasks.md`
3. Build it: `/speckit-implement`, ticking tasks as they are done
4. Check it: tests, type-check, lint and build all pass; update `docs/SETUP.md` if setup changed
5. Commit on a branch and push

## Governance

This constitution guides every spec, plan and review. Changing a principle needs a short note in
the commit message explaining why, and a version bump below (MAJOR: a principle removed or
reversed; MINOR: a principle added; PATCH: wording).

**Version**: 1.2.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-21 (principle VI allows the customer's AI search assistant, spec 014)
