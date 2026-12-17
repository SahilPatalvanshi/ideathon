# Quickstart: validate offer types

Prerequisites: the setup from [`docs/SETUP.md`](../../docs/SETUP.md) works (PostgreSQL running,
`.env` filled in).

## 1. Migrate and seed

```powershell
cd backend
uv run alembic upgrade head
uv run python -m scripts.seed
```

Expected: the seed reports 13 shops and offers of all 16 types. Running it again adds no duplicates.

## 2. Automated tests

```powershell
uv run pytest
```

Expected: all tests pass, including badge rules for every type, validation errors per type,
shopkeeper ownership (404 on another shop's offer), the customer type filter and counts, and
scheduled or ended offers hidden from customers.

## 3. Try it in the app

Start the backend (`uv run uvicorn app.main:app --reload --port 8000`) and the frontend
(`cd frontend; npm run dev`), then open http://localhost:3000.

| Step | Expected |
|---|---|
| Log in as `customer1@example.com` / `Customer@123`, open **Offers** | Offer cards show badges such as `3 FOR ₹999`, `BUY 1 GET 1`, `COUPLE ₹999`, `SPEND ₹2,000 GET ₹500` |
| Tap the **Group & family** filter | Only group offers; every chip shows a count; all 16 chips have at least 1 |
| Tap **Copy** on an offer with a coupon code | Code is copied; a toast confirms |
| Log in as `shopkeeper5@example.com` / `Shop@123`, open **Offers → Add offer** | 16 type cards; picking one shows only its fields |
| Pick **Buy X Get Y**, enter 2 and 1, item "kurtas" | Preview shows `BUY 2 GET 1 FREE` and a suggested title |
| Enter get quantity 0 | Error under the field; Publish is refused |
| Publish, then log in as a customer | The new offer appears in Offers |
| As the shopkeeper, set a start date next week | The offer shows **Scheduled** and customers don't see it |
| Delete an offer attached to a reel | The reel no longer shows an offer badge |

## 4. Quality gates

```powershell
cd frontend
npx tsc --noEmit; npm run lint; npm run build
```
