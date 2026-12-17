# ShopNear: local shop discovery (Ideathon)

Find the right product, at the right nearby shop, with the right offer, all in one place.
The product idea and MVP scope are in [`docs/idea.md`](docs/idea.md).

## What's built so far

- **Login, logout and signup** with JWT in httpOnly cookies, refresh-token rotation and server-side logout.
- **Role-based access** for three roles. It's enforced in the FastAPI backend on every request and mirrored by a Next.js route guard.
  - **Admin:** platform stats; user management (search, filter, activate/deactivate, change role, create admins).
  - **Shopkeeper:** shop profile card, reel and offer insights (views, likes, saves, live and ended offers).
  - **Customer:** categories, live offers, latest reels, saved counts, profile.
- **Database** for the whole MVP: users, categories, shops, offers, reels, saves. Created by a PowerShell script and filled with dummy data.
- **UI:** mobile-first, light and dark mode, accessible forms, built with Tailwind CSS and shadcn/ui.

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui |
| Backend | FastAPI, SQLAlchemy 2, Alembic, Argon2 password hashing, PyJWT |
| Database | PostgreSQL 17 |

## Quick start

```powershell
Copy-Item .env.example .env        # then replace every "change-me"
.\database\create-database.ps1

cd backend
uv sync; uv run alembic upgrade head; uv run python -m scripts.seed
uv run uvicorn app.main:app --reload --port 8000

# second terminal
cd frontend
npm install; npm run dev
```

Open http://localhost:3000 and log in as `admin@example.com` / `Admin@123`, `shopkeeper1@example.com` / `Shop@123` or `customer1@example.com` / `Customer@123`.

**Full step-by-step guide:** [`docs/SETUP.md`](docs/SETUP.md)

## Specs (Spec Kit)

Features are planned with [GitHub Spec Kit](https://github.com/github/spec-kit):

- **Rules for every feature:** [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
- **Feature specs and roadmap:** [`specs/README.md`](specs/README.md)
- **Built so far:** [`specs/001-auth-role-access`](specs/001-auth-role-access/spec.md)
