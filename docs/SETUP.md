# AasPass: setup guide

Every step to run the project on a Windows machine, from a fresh clone to logging in as each role.
Starting on a brand-new computer with nothing installed (PostgreSQL, Node, Python)? Follow [NEW-DEVICE-SETUP.md](NEW-DEVICE-SETUP.md) first.

**Stack:** PostgreSQL 17 · FastAPI (Python) · Next.js 16 (React, Tailwind CSS, shadcn/ui)
**Roles:** `admin`, `shopkeeper`, `customer`

---

## 1. Install the prerequisites

| Tool | Version used | Check with |
|---|---|---|
| PostgreSQL | 17 (running as a Windows service) | `Get-Service postgresql*` |
| Python | 3.12 or newer | `python --version` |
| uv (Python package manager) | 0.11+ | `uv --version` |
| Node.js | 20 or newer (24 used) | `node --version` |
| Git | any | `git --version` |

Install uv with `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"` if it is missing.

---

## 2. Create the `.env` file

All settings live in **one file at the repo root**: `.env`. The database scripts, the FastAPI backend and the Next.js frontend all read it.

```powershell
Copy-Item .env.example .env
notepad .env
```

Replace every `change-me`:

| Key | What to put |
|---|---|
| `PG_SUPERUSER_PASSWORD` | Your local `postgres` user's password (only used to create the app database). |
| `APP_DB_PASSWORD` | Any password for the app's own database user. The script creates the user with it. |
| `JWT_SECRET` | A long random string. Generate one: `python -c "import secrets;print(secrets.token_urlsafe(48))"` |

> `.env` is in `.gitignore` and is never committed. Only `.env.example` (with `change-me` placeholders) goes to GitHub.

---

## 3. Create the database (PowerShell script)

```powershell
.\database\create-database.ps1
```

This creates, using the values in `.env`:

- the login role `shopdiscovery_app`,
- the main database `shopdiscovery`,
- the test database `shopdiscovery_test`.

The script can be run again safely: anything that exists is left alone. If PowerShell blocks the script, run it once with:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\create-database.ps1
```

To **wipe everything and start again**: `.\database\reset-database.ps1` (asks you to type `yes`), then repeat steps 4.2 and 4.3.

More detail: [`database/README.md`](../database/README.md).

---

## 4. Run the backend (FastAPI)

```powershell
cd backend
uv sync                                  # 4.1 install Python packages into backend/.venv
uv run alembic upgrade head              # 4.2 create the tables
uv run python -m scripts.seed            # 4.3 add dummy users, 80 Ahmedabad shops, catalogs, offers and reels
uv run uvicorn app.main:app --reload --port 8000   # 4.4 start the API
```

- API: http://localhost:8000
- Interactive API docs: http://localhost:8000/api/docs
- Health check: http://localhost:8000/api/health

The seed script can be run again at any time. It creates 80 invented demo shops (shopkeeper1 to shopkeeper80) over 40 Ahmedabad neighbourhoods, 16 in each of the five categories, each with 4 to 7 priced products or services. It resets the dummy accounts' passwords and moves the offer dates relative to today, so there are always live and expired offers to look at.

---

**Reel videos (spec 006):** the seed also makes about 34 short demo videos with ffmpeg, which comes inside the `imageio-ffmpeg` Python package (nothing extra to install). They and every uploaded reel are stored in `backend/media/` (git-ignored); set `MEDIA_DIR` in `.env` to keep them elsewhere. The first seed takes about a minute longer for this; later runs skip videos that already exist.

**Search tags (spec 008, optional):** the **Generate tags** button in the product form uses our fine-tuned tag model in [Ollama](https://ollama.com) on this computer. Install Ollama, put the GGUF file from Colab in `finetune/ollama/` and run `ollama create shop-tags-v2 -f Modelfile` in that folder (see [`finetune/RETRAIN-GUIDE.md`](../finetune/RETRAIN-GUIDE.md)). Change `OLLAMA_URL` / `TAG_MODEL` in `.env` only if yours differ. Without Ollama everything else works: shopkeepers type tags by hand, search works, and the seed uses the ready-made tags in `backend/scripts/demo_tags.json`.

**AI chat assistant (spec 014, optional):** put a key from [Groq](https://console.groq.com/keys) in `GROK_API_KEY` and/or one from [Google AI Studio](https://aistudio.google.com/apikey) in `GEMINI_API_KEY` in `.env`, then restart the backend. Groq is tried first, Gemini when Groq is busy or out of quota. The free plans are small (our Groq key allows 100 requests a day per model, and one question uses 2 or 3), so expect "the assistant is busy" on a heavy day. `GROQ_MODELS`, `GEMINI_MODELS` and `CHAT_DAILY_LIMIT` can be changed there too. Without keys the chat says it isn't set up; everything else works. Customers' messages go to these services; names, emails and exact positions don't.

An admin can choose the order on **Admin > AI assistant**: turn Groq, Gemini and Ollama on or off, move them up or down (the first one that is on answers, the rest are the fallback) and change their model names. It works from the next question, without a restart. To use **Ollama**, run it at `OLLAMA_URL`, pull a model that can call tools (`ollama pull qwen2.5:3b`, the default in `OLLAMA_CHAT_MODELS`) and turn it on there. Keys and addresses stay in `.env`. After pulling the code, run `alembic upgrade head` once for the new `ai_settings` table.

## 5. Run the frontend (Next.js)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

The frontend forwards every `/api/*` request to the backend (`BACKEND_URL` in `.env`), so the backend must be running.

### Two ways to run the frontend

| Run | Command | Who can open it |
|---|---|---|
| **Normal** | `npm run dev` | Only this computer: http://localhost:3000 |
| **LAN (Wi-Fi)** | `npm run dev:lan` | This computer, plus phones and laptops on the same Wi-Fi/router (e.g. your Airtel router): `http://<this computer's IP>:3000` |

Run only one of them at a time (both use port 3000). In the localhost app they are the services **Frontend (Next.js)** and **Frontend on Wi-Fi (LAN)**.

For the LAN run:

1. Find this computer's address: `ipconfig` → *Wireless LAN adapter Wi-Fi* → *IPv4 Address* (e.g. `192.168.1.21`). It can change when the router restarts.
2. On the phone (same Wi-Fi), open `http://192.168.1.21:3000` and log in as usual.
3. Windows Firewall must allow **Node.js JavaScript Runtime** on the Wi-Fi's network type (the "Allow access" prompt the first time Node runs). Check with: `Get-NetFirewallRule -DisplayName "Node.js JavaScript Runtime" | Select-Object Profile, Enabled, Action`.
4. Only port 3000 is shared. The backend (8000) and PostgreSQL stay on this computer; the frontend forwards `/api/*` to them.

Notes:
- **Location (GPS) is off on the LAN address.** Browsers only share location on `https` pages or on `localhost`. On a phone, the Nearby page says so; use **Change** to pick your area instead. Everything else works. To use real GPS (and install the app) on a phone, open it through an HTTPS ngrok tunnel instead: see [PHONE-TESTING.md](PHONE-TESTING.md).
- Some routers have *AP / client isolation* or a guest network that stops devices from seeing each other. If the phone can't load the page, join the main (not guest) Wi-Fi or turn isolation off in the router.
- Opening it from a hostname instead of the IP (e.g. `http://my-laptop:3000`)? Add it to `LAN_HOSTS` in `.env` (comma-separated), then restart. This computer's own IP addresses are allowed automatically.
- For a faster demo on many phones, use a production build: `npm run build`, then `npm run start:lan`.
- Use the LAN run only on a network you trust: anyone on that Wi-Fi can open the app.

---

## 6. Log in with the dummy accounts

| Role | Email | Password | Lands on |
|---|---|---|---|
| Admin | `admin@example.com` | `Test@1234` | `/admin` |
| Shopkeeper | `shopkeeper1@example.com` … `shopkeeper80@example.com` | `Test@1234` | `/shopkeeper` |
| Customer | `customer1@example.com` … `customer6@example.com` | `Test@1234` | `/customer` |

In development, the login page has **Admin / Shopkeeper / Customer** demo buttons that fill these in.

The 80 demo shops are spread over 40 Ahmedabad neighbourhoods, 16 in each of the five categories (Food & Restaurants, Fashion & Footwear, Salon & Beauty, Car & Bike Service, Health & Fitness). Each has 4 to 7 products or services with prices. shopkeeper1 is StepUp Footwear in Satellite; the full list is in `backend/scripts/seed.py` and `backend/scripts/seed_ahmedabad.py`.

All shops, people and Instagram handles are invented (handles end in `.demo`); only the area names are real.
Together they run a live offer of every one of the 16 offer types (see `specs/002-offer-types/spec.md`).

> These passwords are for local development only. Never run the seed script against a real server.

---

## 7. Run the tests

```powershell
cd backend
uv run pytest
```

The tests use the separate `shopdiscovery_test` database, which they create and empty themselves. They cover:

- signup, including that nobody can sign up as admin;
- login, the httpOnly cookies, wrong passwords and deactivated accounts;
- token refresh and rotation, and that a reused old refresh token is rejected;
- logout revoking the session;
- every role getting `403` on the other roles' endpoints, and `401` when logged out;
- admin user management, including that a role change or deactivation applies immediately.

Frontend checks:

```powershell
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## 8. How login and roles work

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js (proxy.ts)
    participant F as FastAPI
    participant D as PostgreSQL

    B->>N: POST /api/auth/login
    N->>F: forwarded (rewrite)
    F->>D: check email + Argon2 password hash
    F-->>B: Set-Cookie access_token (15 min) + refresh_token (7 days), both httpOnly
    B->>N: GET /shopkeeper
    N->>N: verify access_token (JWT_SECRET), read role
    alt role matches the page
        N-->>B: page
    else other role
        N-->>B: redirect /forbidden
    else no valid session
        N-->>B: redirect /login?next=/shopkeeper
    end
    B->>N: GET /api/shopkeeper/dashboard
    N->>F: forwarded
    F->>D: load user, check role again
    F-->>B: data (or 401 / 403)
```

- **Two layers of protection.** `frontend/src/proxy.ts` sends each role to its own pages for a smooth experience. The real check is in FastAPI: every endpoint uses `require_roles(...)` (`backend/app/api/deps.py`), which reads the user's **current** role from the database. A role change or deactivation therefore works at once, even with an old token.
- **Tokens in httpOnly cookies.** JavaScript can't read them, which protects them from XSS. The browser only talks to `localhost:3000`, so the cookies are first-party.
- **Refresh rotation.** Each refresh token works once. If an old one is used again, every session of that user is ended.
- **Logout** revokes the refresh token in the database and clears both cookies.
- **Signup** only allows `customer` or `shopkeeper`. Admins come from the seed script, or an admin creates them under **Users → New admin**.
- **No Django admin.** The backend is FastAPI. All admin screens are custom Next.js pages.

---

## 9. Project layout

```
.env.example            settings template (committed)
.env                    your real settings (git-ignored)
database/               PowerShell scripts that create / reset the database
backend/
  app/main.py           FastAPI app, routers under /api
  app/core/             settings (.env), password hashing, JWT
  app/models/           SQLAlchemy tables: users, categories, shops, offers, reels, saves, refresh_tokens
  app/api/deps.py       current user + require_roles()
  app/api/routes/       auth, admin, dashboards
  alembic/              migrations
  scripts/seed.py       dummy data
  tests/                pytest suite
frontend/
  src/proxy.ts          route guard by role
  src/app/              pages: /, /login, /signup, /admin, /shopkeeper, /customer, /forbidden
  src/components/       app shell, dashboards, forms, UI kit (shadcn/ui on Base UI)
  src/lib/api.ts        fetch wrapper with automatic token refresh
docs/
  idea.md               the product idea (MVP scope)
  SETUP.md              this guide
```

### API endpoints

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/register` | anyone (customer or shopkeeper) |
| POST | `/api/auth/login` · `/api/auth/refresh` · `/api/auth/logout` | anyone |
| GET / PATCH | `/api/auth/me` | any logged-in user |
| GET | `/api/admin/stats` · `/api/admin/users` | admin |
| POST | `/api/admin/users` (create admin) | admin |
| PATCH | `/api/admin/users/{id}` (activate, change role) | admin |
| GET | `/api/shopkeeper/dashboard` | shopkeeper |
| GET | `/api/customer/dashboard` | customer |
| GET | `/api/categories` | public |
| POST | `/api/shopkeeper/catalog/generate-tags` | shopkeeper |
| GET | `/api/shopkeeper/catalog?q=` (search own items) | shopkeeper |
| GET | `/api/customer/search/items?q=` (also `radius`, `category`, `min_price`, `max_price`, `sort`) | customer |
| GET | `/api/customer/search/offers?q=` (also `radius`, `category`, `types`, `minimum_discount`, `sort`) | customer |
| GET | `/api/customer/items/{id}` (product page) | customer |

---

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| `psql.exe not found` | Add `C:\Program Files\PostgreSQL\17\bin` to PATH. The script also looks there by itself. |
| `password authentication failed for user "postgres"` | `PG_SUPERUSER_PASSWORD` in `.env` is wrong. |
| `'X' in .env is still 'change-me'` | Put real values in `.env` (step 2). |
| Script blocked: "running scripts is disabled" | Use `powershell -ExecutionPolicy Bypass -File .\database\create-database.ps1`. |
| Port 5432 / 8000 / 3000 already in use | Stop the other program, or change `PG_PORT` / `BACKEND_URL` / the `--port` flags. |
| Login page says "The server is not responding" | The backend isn't running (step 4.4). |
| Logged in, but every page sends you back to `/login` | `JWT_SECRET` must be identical for backend and frontend. Both read it from the root `.env`, so restart both after changing it. |
| Generate tags says "Couldn't make tags right now" | Ollama isn't running or the model is missing: `ollama list` should show `shop-tags-v2`. The first call after a restart loads the model and can take a minute. |
| Want a clean database | `.\database\reset-database.ps1`, then `uv run alembic upgrade head` and `uv run python -m scripts.seed`. |

---

## 11. What's next (from `docs/idea.md`)

The database tables for all MVP features exist already. The next screens to build:

1. Shopkeeper: create and edit the shop profile.
2. Shopkeeper: upload, edit and delete reels, and attach an offer.
3. Customer: search by product, shop, category, area or offer.
4. Customer: reel feed, compare offers, shop page, Saved page.

Offers of 16 types (create, edit, delete, preview, customer filters) are done: `specs/002-offer-types`.
Offer view insights (admin **Offer insights** page, shopkeeper viewers, customer offer details) are done: `specs/003-offer-view-insights`. The seed adds demo views from customer1–6.
The full roadmap is in `specs/README.md`.

These are already shown as **Soon** in the navigation.
