# Quickstart: Shop Setup, Catalog, Ahmedabad Data and New Theme

## Prerequisites

Database, backend and frontend set up as in [docs/SETUP.md](../../docs/SETUP.md).

## Set up

```powershell
cd backend; uv run alembic upgrade head; uv run python -m scripts.seed; cd ..
```

Then start the backend and frontend (localhost app, or `uv run fastapi dev` + `npm run dev`).

## Checks

1. **Automated**: `cd backend; uv run pytest` and `cd frontend; npx tsc --noEmit; npm run lint; npm run build` all pass.
2. **New shopkeeper** (US1): sign up as a shopkeeper → you land on *Set up your shop*. Pick a pin
   in Bopal, choose *Car & Bike Service*, save → dashboard. A pin in Vadodara is refused.
3. **Catalog** (US2): *My catalog* → *Add service* "Full bike service", *From* ₹499, press *Add row*
   twice: Duration → "3 hours", Includes → "Oil change, wash". Save, then hide it.
4. **Customer view** (US3): sign in as `customer1@example.com` / `Customer@123`, open a demo
   Fashion shop → *Products* tab lists items with sizes and prices.
5. **City coverage** (US4): on Nearby set the area to Chandkheda, Maninagar, Bopal, Naroda and
   Vastrapur; each shows at least 5 shops within 3 km.
6. **Offer ideas** (US5): as a salon shopkeeper open *New offer* → tap *Bridal package*; the form fills in.
7. **Theme** (US6): check home, shop profile, shopkeeper dashboard and admin users in light and dark mode.

Data contract: [contracts/api.md](contracts/api.md). Entities: [data-model.md](data-model.md).
