# AasPass: know before you go (Ideathon)

Offers, details and locations of shops near you. Check the deal and find the shop before you step out.
The product idea and MVP scope are in [`docs/idea.md`](docs/idea.md).

## What's built so far

- **Login, logout and signup** with JWT in httpOnly cookies, refresh-token rotation and server-side logout.
- **Role-based access** for three roles. It's enforced in the FastAPI backend on every request and mirrored by a Next.js route guard.
  - **Admin:** platform stats; user management (search, filter, activate/deactivate, change role, create admins).
  - **Shopkeeper:** shop profile card, reel and offer insights (views, likes, saves, live and ended offers).
  - **Customer:** categories, live offers, latest reels, saved counts, profile.
  - **Shop setup and catalog (spec 005):** after signup a shopkeeper sets up their shop (one of five categories, pin on the map, Ahmedabad only for now), then lists products or services with prices and any number of detail rows (Size → 7, 8, 9). Customers see them on the shop page. The seed fills Ahmedabad with 80 invented demo shops across 40 neighbourhoods.
  - **Reels (spec 012):** shopkeepers upload short videos (stored and compressed on our own server, no cloud), attach a live offer and products, reply to comments; customers swipe a full-screen feed (nearest shops first) and like, save, share, comment and report; admins review reports. The seed generates demo reel videos locally.
  - **Nearby map:** a clean street map (MapLibre + free OpenFreeMap tiles, no key) of nearby shops by real distance, with category, distance and discount filters, a shop preview card, and a shop page with live offers, reels, Save and a free Open in Google Maps link.
- **Multilingual search (spec 014):** while adding a product or service, the shopkeeper taps **Generate tags** and our own fine-tuned model (Gemma 3 4B in local Ollama, see `finetune/`) suggests search words in English, Hindi, Gujarati, Hinglish and Gujlish with common misspellings; the shopkeeper edits them before saving. Customers search nearby products and services in any of these languages, with spelling mistakes (PostgreSQL `pg_trgm`), and shopkeepers search their own catalog the same way.
- **AasPass redesign (spec 015):** landing page with the animated shop scene and live platform numbers, the AasPass palette and fonts in light and dark, a collapsible sidebar, city at signup (area optional), maps that follow day and night, a My shop details view with Edit, and a full-page add-product form with a live customer preview. Every page is checked from 360 px phones to desktops.
- **Audience insights (spec 016):** customers add gender, date of birth, interests, language, bio and a profile photo; shopkeepers and admins get charts (views per day, gender, age group, area, interests, language) for 7, 30 or 90 days, hidden below 5 people.
- **City map and Saved (spec 017):** a full-screen map with filters on top, an *In the city* distance, a side panel with Saved shops, products and reels, and Open in maps everywhere.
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
npm install; npm run dev          # only this computer
# or: npm run dev:lan              # also phones/laptops on the same Wi-Fi, at http://<this PC's IP>:3000
```

Open http://localhost:3000 and log in as `admin@example.com` / `Test@1234`, `shopkeeper1@example.com` / `Test@1234` or `customer1@example.com` / `Test@1234`.

**Full step-by-step guide:** [`docs/SETUP.md`](docs/SETUP.md). New computer with nothing installed? Start with [`docs/NEW-DEVICE-SETUP.md`](docs/NEW-DEVICE-SETUP.md) (installs PostgreSQL, Node and uv from the command line).

## Specs (Spec Kit)

Features are planned with [GitHub Spec Kit](https://github.com/github/spec-kit):

- **Rules for every feature:** [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
- **Feature specs and roadmap:** [`specs/README.md`](specs/README.md)
- **Built so far:** [`specs/001-auth-role-access`](specs/001-auth-role-access/spec.md)
