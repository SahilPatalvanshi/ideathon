# AasPass: know before you go (Ideathon)

Offers, details and locations of shops near you. Check the deal and find the shop before you step out.
The product idea and MVP scope are in [`docs/idea.md`](docs/idea.md).

## What's built so far

- **Login, logout and signup** with JWT in httpOnly cookies, refresh-token rotation and server-side logout.
- **Role-based access** for three roles. It's enforced in the FastAPI backend on every request and mirrored by a Next.js route guard.
  - **Admin:** platform stats; user management (search, filter, activate/deactivate, change role, create admins).
  - **Merchant:** shop profile card, reel and offer insights (views, likes, saves, live and ended offers).
  - **Customer:** categories, live offers, latest reels, saved counts, profile.
  - **Shop setup and catalog (spec 005):** after signup a merchant sets up their shop (one of five categories, pin on the map, Ahmedabad only for now), then lists products or services with prices and any number of detail rows (Size → 7, 8, 9). Customers see them on the shop page. The seed fills Ahmedabad with 80 invented demo shops across 40 neighbourhoods.
  - **Product photos and videos:** each catalog item takes up to 8 photos and 3 short videos (60 seconds, 50 MB each). Videos are compressed on our own server like reels and play on the product page, after the photos.
  - **Shop ratings (spec 015):** customers give a shop 1 to 5 stars with an optional message (one review each, which they can edit or delete). The average shows on the shop page and in Nearby. Merchants see the average and every review on My shop and the dashboard, read-only. The seed adds dummy reviews; `uv run python -m scripts.seed_reviews` adds them to shops already in the local database.
  - **Saved offers:** every offer card and offer details has a Save button; saved offers are on the website's Saved page.
  - **Reels (spec 006):** merchants upload short videos (stored and compressed on our own server, no cloud), attach a live offer and products, reply to comments; customers swipe a full-screen feed (nearest shops first) and like, save, share, comment and report; admins review reports. The seed generates demo reel videos locally.
  - **Nearby map:** a clean street map (MapLibre + free OpenFreeMap tiles, no key) of nearby shops by real distance, with category, distance and discount filters, a shop preview card, and a shop page with live offers, reels, Save and a free Open in Google Maps link.
- **Multilingual search (spec 008):** while adding a product or service, the merchant taps **Generate tags** and our own fine-tuned model (Gemma 3 4B in local Ollama, see `finetune/`) suggests search words in English, Hindi, Gujarati, Hinglish and Gujlish with common misspellings; the merchant edits them before saving. Customers search nearby products and services in any of these languages, with spelling mistakes (PostgreSQL `pg_trgm`), and merchants search their own catalog the same way.
- **Search offers too, with filters (spec 013):** the search box finds live offers as well as products and services, by the words in the offer, its shop and its category. Results have tabs (All, Products & services, Offers) and filters: distance, category, price, kind of offer, least discount, and sorting. On the website and in the mobile app.
- **AI chat assistant for customers (spec 014):** ask in English, Hindi, Gujarati or a mix, for example "veg thali under 200 within 3 km". It searches products, services, offers, shops and reels with our own search functions, shows the results as cards, and can save or unsave them. Chats are kept in the account. An admin chooses which of Groq, Gemini and our own Ollama answer, in which order, with which models; keys go in `.env`. On the website and in the mobile app.
- **AasPass redesign (spec 009):** landing page with the animated shop scene and live platform numbers, the AasPass palette and fonts in light and dark, a collapsible sidebar, city at signup (area optional), maps that follow day and night, a My shop details view with Edit, and a full-page add-product form with a live customer preview. Every page is checked from 360 px phones to desktops.
- **Audience insights (spec 010):** customers add gender, date of birth, interests, language, bio and a profile photo; merchants and admins get charts (views per day, gender, age group, area, interests, language) for 7, 30 or 90 days, hidden below 5 people.
- **City map and Saved (spec 011):** a full-screen map with filters on top, an *In the city* distance, a side panel with Saved shops, products and reels, and Open in maps everywhere.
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

Open http://localhost:3000 and log in as `admin@example.com` / `Test@1234`, `merchant1@example.com` / `Test@1234` or `customer1@example.com` / `Test@1234`.

**Full step-by-step guide:** [`docs/SETUP.md`](docs/SETUP.md). New computer with nothing installed? Start with [`docs/NEW-DEVICE-SETUP.md`](docs/NEW-DEVICE-SETUP.md) (installs PostgreSQL, Node and uv from the command line).

## Specs (Spec Kit)

Features are planned with [GitHub Spec Kit](https://github.com/github/spec-kit):

- **Rules for every feature:** [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
- **Feature specs and roadmap:** [`specs/README.md`](specs/README.md)
- **Built so far:** [`specs/001-auth-role-access`](specs/001-auth-role-access/spec.md)
