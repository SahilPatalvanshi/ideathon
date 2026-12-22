# Implementation Plan: Search offers too, with filters

**Spec**: [spec.md](spec.md). No database change.

## Research
- Demo data: 145 live offers. "joota" is in 0 offer texts, but 33 offers belong to shops that sell
  joota. The user chose own-text matching only, so results stay exact.
- The offer text is built in the query (`concat_ws`) and matched with `pg_trgm`, as for products. With a
  few hundred live offers this needs no index; with thousands, store a `search_text` column with a
  trigram index as in spec 008.
- The discount comes from Python (`discount_percent`, the rule the map uses), so discount, distance and
  counts per kind are worked out after the query.

## Steps
1. **Backend** `app/catalog/search.py`: `offer_match(q)`. `app/api/routes/search.py`: filters and sort
   for items, new `/offers` with `counts` per kind (before the kind filter). Schemas `OfferSearchResult`, `OfferSearchPage`.
2. **Web**: results page `item-search.tsx` with tabs, filters kept in the address
   (`lib/search-filters.ts`); shared `PillSelect` and `OfferTypeChips`; offers in the header list.
3. **App**: search screen with the same tabs, a Filters button that opens a panel, offers in the results.
4. Offer cards on both show the distance when it is known.

## Constitution check
Role checked by `CustomerUser` (II); live dates in the query (III); tests for access and dates (IV);
375 px first, labels, dark mode (V); no new dependency (VI).
