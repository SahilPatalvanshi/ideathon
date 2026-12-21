# Implementation Plan: Search next to the logo, and a product page

**Spec**: [spec.md](spec.md). No database change.

1. **Backend** `app/api/routes/items.py`: `GET /customer/items/{id}` (`ItemDetail` with `ItemShop` in
   `app/schemas/catalog.py`). Same visibility rule as saving an item (spec 011).
2. **Web** `components/customer/header-search.tsx`: combobox in the `AppShell` header for customers.
   Inline from `md` up; below that a button opens it over the bar. `/customer/search?q=` stays as the
   full results page and reads the query from the address. Nav item and Home search bar go.
3. **Web** `/customer/items/[id]` → `components/customer/item-page.tsx`.
4. **App**: search button in `AppHeader` opens the existing search screen (no longer a tab);
   new screen `app/items/[id].tsx`.
5. **Explore panel** (web: under the header box; app: the search screen before typing): recent searches
   from `lib/recent-searches.ts` (localStorage / AsyncStorage), ideas, `GET /categories`.
6. **Theme**: `ThemeMenu` only before login; `ThemeOptions` card in `profile-form.tsx`; app header
   without `ThemeToggle` and palette button.
7. Results, shop product lists and Saved link to the product page.
