# Research: Offer types

All Technical Context items were known from feature 001; nothing needed clarification. These are
the design decisions and why.

## 1. How to store 16 different shapes of offer

- **Decision**: Keep one `offers` table. Add `offer_type` (a PostgreSQL enum of the 16 keys),
  `details` (JSONB, the type's own fields), `terms` (text) and `badge_text` (custom badge, max 24).
  Remove `discount_percent`; the migration moves it into `details.percent` with type `percentage`.
- **Rationale**: Every offer shares title, dates, shop and status; only a handful of fields differ
  per type. One table keeps "live offers", admin stats, reels' `offer_id` and saves unchanged.
  Validation is strict at the API layer (one Pydantic model per type), so JSONB doesn't mean "anything goes".
- **Alternatives**: One table per type (16 joins for every list; rejected). Nullable columns for
  every possible field (~25 mostly-empty columns; harder to evolve; rejected).

## 2. Validating type-specific details

- **Decision**: One Pydantic model per type in `backend/app/offers/types.py`, registered in a single
  `OFFER_TYPES` registry with name, example, icon, field metadata, the details model and a badge
  function. The request body carries `offer_type` + `details`; the API validates `details` with the
  model for that type and returns field errors located at `details.<field>`.
- **Rationale**: One place defines a type. Adding a 17th type later means adding one registry entry.
- **Alternatives**: Pydantic discriminated union inside `details` (needs the type repeated inside
  `details`; error locations are noisier); rejected.

## 3. Where the headline badge is built

- **Decision**: On the server only. Every offer response includes `headline` (for example
  `3 FOR ₹999`) and a `summary` line. The shopkeeper form's live preview calls
  `POST /api/shopkeeper/offers/preview`, debounced 300 ms.
- **Rationale**: One implementation of 16 badge rules, tested once, so the preview can never differ
  from what customers see.
- **Alternatives**: Duplicating badge rules in TypeScript (two copies drift; rejected).

## 4. Driving the form from the server

- **Decision**: `GET /api/offer-types` returns, for each type, its key, name, example, icon and a
  list of fields (`name`, `label`, `kind` = text | int | money | percent | choice | date,
  `required`, `help`, `placeholder`, `options`). The frontend renders fields generically.
- **Rationale**: Field labels, required flags and help text live next to the validation rules.
- **Alternatives**: Hand-written form per type (16 components; rejected).

## 5. Offer status

- **Decision**: `status` is computed, never stored: `scheduled` (start > today), `live`, `ended`
  (end < today). Customers only get `live`.
- **Rationale**: Constitution III: fresh information only, no background jobs.

## 6. Ownership checks

- **Decision**: Shopkeeper offer routes look up offers with `shop.owner_id == current user`;
  someone else's offer returns 404, and a shopkeeper with no shop gets 409 "Set up your shop first".
- **Rationale**: 404 avoids revealing other shops' offer ids.

## 7. Money formatting

- **Decision**: Whole rupees (integers). Badges use Indian digit grouping (`₹1,499`, `₹2,00,000`),
  implemented in a small Python helper; the frontend uses `Intl.NumberFormat("en-IN")`.

## 8. Demo data

- **Decision**: Add 9 fictional shops (shopkeeper5–13) in CG Road, Law Garden, Prahlad Nagar,
  Bodakdev, SG Highway, Navrangpura, Maninagar and Satellite; add categories "Food & Cafes",
  "Gaming & Fun" and "Salon & Spa". The seed syncs each demo shop's offers (adds, updates, and
  removes demo offers no longer listed) and guarantees at least one live offer per type.
- **Rationale**: Real Ahmedabad areas make the demo feel local; invented names avoid showing offers
  that real businesses aren't running (the research examples came from old Instagram posts).

## 9. Routing for the edit page under Cache Components

- **Decision**: `/shopkeeper/offers/new` and `/shopkeeper/offers/[id]` render a client form that
  reads the id with `useParams()` inside `<Suspense>`.
- **Rationale**: Next 16 with `cacheComponents` needs request-time data under a Suspense boundary;
  the data itself is fetched client-side like the other dashboards.
