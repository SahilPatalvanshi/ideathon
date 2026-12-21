# Implementation Plan: Full-screen city map, saved panel and product photos

**Branch**: `017-city-map-saved` | **Spec**: [spec.md](spec.md)

1. **City bounds** in `app/core/cities.py` (`CITY_BOUNDS`, box per listed city). Nearby: `city` param
   wins over `radius`; response adds `city` and `bounds`.
2. **Item saves**: migration adds `saves.item_id` (FK catalog_items, cascade), swaps the check to
   `num_nonnulls(shop_id, reel_id, offer_id, item_id) = 1`, adds `uq_save_item`.
3. **Routes** `app/api/routes/saved.py`: item save/unsave, `GET /customer/saved`.
4. **Frontend**: `NearbyShops` becomes a full-bleed layout (`-m` to cancel page padding, height
   `100dvh - header - bottom nav`); `MapFilters` bar floats on the map; `SidePanel` with tabs
   "On the map" / "Saved"; `SavedLists` shared with the new `/customer/saved` page; `SaveItemButton`
   on product cards. `ShopsMap` takes `bounds` and skips the radius circle in city mode.
5. **Photos**: `scripts/catalog_photos.py` downloads a fixed list (URL, author, licence) into
   `media/catalog/`, writes CREDITS.md and sets `image_url` on matching demo items. Runs only with the
   user's go-ahead.
