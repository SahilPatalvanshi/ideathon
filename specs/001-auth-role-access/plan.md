# Implementation Plan: Login, logout and role-based access

**Branch**: `001-auth-role-access` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

Email and password auth with JWT in httpOnly cookies, three roles enforced by a FastAPI
dependency on every protected route, and a Next.js proxy that redirects pages by role. The full MVP
schema (users, categories, shops, offers, reels, saves) is created now so later features only add
screens and endpoints. PostgreSQL is set up by PowerShell scripts from one repo-root `.env`.

## Technical Context

**Language/Version**: Python 3.12+ (backend), TypeScript 5 / Node 24 (frontend)

**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic, PyJWT, pwdlib[argon2], pydantic-settings; Next.js 16, React 19, Tailwind CSS 4, shadcn/ui (Base UI), jose, next-themes, sonner

**Storage**: PostgreSQL 17 (`shopdiscovery`, plus `shopdiscovery_test` for tests)

**Testing**: pytest + FastAPI TestClient against the test database; `tsc`, ESLint and `next build` for the frontend

**Target Platform**: Web, mobile-first; developed on Windows

**Project Type**: Web application (frontend + backend)

**Performance Goals**: Dashboards load in one API call each

**Constraints**: No Django; no secrets in git; tokens never readable by JavaScript

**Scale/Scope**: MVP / hackathon: 3 roles, ~12 pages

## Constitution Check

| Principle | How this plan meets it |
|---|---|
| I. Two sides, three roles | Role enum on `users`; `/admin`, `/shopkeeper`, `/customer` areas |
| II. Security on the server | `require_roles()` on every protected route; role read from DB; httpOnly cookies; Argon2; rotating refresh tokens |
| III. Fresh information only | Offer "active" computed from dates in queries; expired reel offers hidden from customers |
| IV. Tested | 28 backend tests on the test database; type-check, lint and build pass |
| V. Mobile-first UI | Bottom nav on phones, 44px targets, AA contrast, labelled fields, dark mode |
| VI. Simple | Read-only dashboards; editing comes in later specs |

## Key Decisions

- **Cookies through a same-origin rewrite.** `next.config.ts` rewrites `/api/*` to FastAPI, so
  cookies are first-party and the browser needs no CORS.
- **Proxy refreshes the session.** `frontend/src/proxy.ts` verifies the access token with the shared
  `JWT_SECRET`; if it's expired, it calls `/api/auth/refresh` and passes the new cookies on.
- **Refresh token reuse detection.** A refresh token works once; reusing a rotated one revokes all
  of the user's sessions.
- **Full page load on login and logout.** Next 16 keeps visited routes mounted, so a reload makes
  sure no previous user's data stays in memory.
- **One `.env` at the repo root.** Read by `database/*.ps1`, `backend/app/core/config.py` and
  `next.config.ts` (via `@next/env`).

## Project Structure

### Documentation (this feature)

```text
specs/001-auth-role-access/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
database/            create-database.ps1, reset-database.ps1, lib.ps1
backend/
├── app/
│   ├── core/        config.py (settings from .env), security.py (hashing, JWT)
│   ├── models/      user.py, shop.py (Category, Shop, Offer, Reel, Save), token.py
│   ├── schemas/     request and response models
│   ├── api/deps.py  get_current_user, require_roles
│   └── api/routes/  auth.py, admin.py, dashboards.py
├── alembic/         migrations
├── scripts/seed.py  dummy data
└── tests/           test_auth.py, test_rbac.py
frontend/src/
├── proxy.ts         page guard by role
├── lib/             api.ts (fetch + refresh), roles.ts, types.ts
├── components/      app-shell, auth/, admin/, shopkeeper/, customer/, ui/
└── app/             (auth)/login, (auth)/signup, admin, shopkeeper, customer, forbidden
```

**Structure Decision**: Web application with `backend/` and `frontend/` folders, plus `database/`
for setup scripts.

## API

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/register` | public (customer or shopkeeper only) |
| POST | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | public |
| GET, PATCH | `/api/auth/me` | any signed-in user |
| GET | `/api/admin/stats`, `/api/admin/users` | admin |
| POST | `/api/admin/users` (new admin) | admin |
| PATCH | `/api/admin/users/{id}` (active, role) | admin |
| GET | `/api/shopkeeper/dashboard` | shopkeeper |
| GET | `/api/customer/dashboard` | customer |
| GET | `/api/categories`, `/api/health` | public |

Interactive docs: http://localhost:8000/api/docs

## Complexity Tracking

None: no constitution violations.
