# Research: Nearby shops map

## Map library

- **Decision (updated 2026-12-17)**: MapLibre GL JS 5 with OpenFreeMap's free vector tiles and its light "liberty" style (`https://tiles.openfreemap.org/styles/liberty`).
- **Why**: Free with no key, account or view limit, and commercial use allowed (openfreemap.org). It looks like a normal Google street map, with area, road and place names. Smooth `flyTo` flights when the area changes, and tilting shows 3D buildings.
- **Before**: Leaflet + OpenStreetMap raster tiles (first version). A dark 3D "night" look was tried and dropped: area names were hard to read.
- **Alternatives**: Google Maps JS (needs a billing key); CARTO Voyager raster tiles (now need an API key).
- **Caveats**: OpenFreeMap gives no uptime guarantee (self-hosting is possible). MapLibre needs WebGL; without it the page says so and the shop list still works. The credit line (OpenFreeMap, OpenMapTiles, OpenStreetMap) is added by MapLibre.
- **Note**: MapLibre needs `window`, so the map is loaded with `next/dynamic(..., { ssr: false })`. Pins are HTML markers styled with our CSS.

## Distance

- **Decision**: Haversine on stored coordinates, Earth radius 6,371,008.8 m. A bounding box (±radius in degrees, longitude scaled by cos(latitude)) is applied in SQL, then exact distance in Python.
- **Why**: Accurate to well under 0.5% at city scale; no PostGIS or extension needed; a few hundred shops at most per box.
- **Alternatives**: PostGIS `ST_DWithin` (needs an extension and migration of types), `earthdistance` extension.

## Discount %

- **Decision**: Derived from the offer type's details (see spec FR-007), not stored.
- **Why**: The 16 offer types already store the numbers; storing a copy could drift.

## Live offers

- Same rule as features 002/003: `start_date <= today <= end_date` using `date.today()` on the server.

## Location denied

- **Decision**: Show every registered shop with coordinates, hide distances and the radius filter, show a banner with "Try again".
- **Why**: The customer still gets value; no fake default location is invented.
