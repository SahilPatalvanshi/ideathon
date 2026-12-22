# Implementation Plan: Shop ratings

**Spec**: [spec.md](spec.md)

## Data
Table `shop_reviews` (migration `d5f1b3c8a629`): shop, user, stars (1 to 5, checked by the database), message,
created and updated time; unique per shop and user. The merchant side needs no database change.

## Steps
1. **Backend**: `app/reviews.py` works out averages and one shop's reviews. Customer routes are in
   `routes/shops.py`. `routes/my_shop.py` adds `GET /merchant/shop/reviews` with the same function, and
   `routes/dashboards.py` adds the average to the merchant dashboard.
2. **Web**: `components/shops/shop-reviews.tsx` shares the summary and review rows between the customer's
   section and the read-only `MyShopReviews`, shown on My shop. The dashboard's shop card links to it.
3. **App**: the same split in `mobile/src/components/shop-reviews.tsx`, on the My shop tab and dashboard.
4. **Demo data**: `scripts/seed_reviews.py`, also run by the seed.

## Constitution check
Roles checked on the server (II); tests for access and numbers (IV); small screens, labels and dark mode (V);
no new dependency (VI).
