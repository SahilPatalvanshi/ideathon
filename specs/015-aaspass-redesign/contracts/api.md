# API changes (spec 015)

## New: `GET /api/public/stats`

No login needed. Cached by the landing page for 5 minutes.

```json
{ "shops": 40, "items": 415, "live_offers": 63, "areas": 18 }
```

- `shops`: shops whose owner account is active.
- `items`: visible catalog items of those shops.
- `live_offers`: offers of those shops that are live today (started, not ended).
- `areas`: distinct non-empty shop areas.

## Changed: `POST /api/auth/register`

New required field `city` (one of the supported cities). `area` stays optional.

```json
{ "role": "customer", "full_name": "Asha Patel", "email": "asha@example.com",
  "password": "Test@1234", "city": "Vadodara", "area": null }
```

A city outside the list returns 422 with `loc: ["body", "city"]` and message "Choose a city from the list".

## Changed: `PATCH /api/auth/me`

Accepts optional `city` (same check). `UserOut` everywhere now includes `city`.
