# Implementation Plan: Rich customer profiles and audience insights with charts

**Branch**: `016-audience-insights` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

## Summary

Add optional profile fields and a profile photo to users; add two aggregate endpoints
(`/shopkeeper/insights`, `/admin/insights`); draw the charts with small hand-written SVG components
(no chart library); seed 150 extra demo customers and 90 days of activity.

## Technical Context

**Stack**: FastAPI, SQLAlchemy 2, Alembic, PostgreSQL 17; Next.js 16, React 19, Tailwind 4
**New dependencies**: none. Photos are re-encoded with the bundled ffmpeg (imageio-ffmpeg), as reels are.
**Testing**: pytest; tsc, eslint, next build; browser check in light and dark, 375 px and desktop

## Constitution Check

- Security: photos only for logged-in users; uploads sniffed by magic bytes and re-encoded (metadata stripped); breakdowns hidden under 5 people; each endpoint role-checked.
- Simplicity: no chart dependency; charts are ~200 lines of SVG + React shared by both pages.
- Accessibility: every chart has an aria description, tooltips on focus, value labels and a table view.

## Design decisions

1. **Columns** on `users`: `gender` (string enum: female, male, non_binary, prefer_not), `date_of_birth`
   (date), `interests` (JSONB list, default []), `preferred_language` (en/hi/gu), `bio` (≤160),
   `photo_file` (file name in `media/avatars/`).
2. **Photo**: `POST /api/auth/me/photo` (multipart `file`), `DELETE /api/auth/me/photo`,
   `GET /api/users/{id}/photo` (any logged-in user, `Cache-Control: private`). Saved via
   `ffmpeg -i in -vf "crop=min(iw\,ih):min(iw\,ih),scale=512:512" -map_metadata -1 -q:v 4 out.jpg`.
   `UserOut.photo_url` = `/api/users/{id}/photo?v=<file stem>` (cache-busting) or null.
3. **Insights query** (`app/insights.py`): one `UNION ALL` of activity events
   `(user_id, day, kind)` from offer_views, reel_views, reel_likes and saves, filtered to the shop and
   range; totals and daily series by `kind`; audience = distinct user ids joined to active customers;
   breakdowns computed in SQL with `CASE` for age groups (age from `date_of_birth` at today).
   Previous-period totals use the same query over the preceding window.
4. **Charts** (`components/charts/`): `BarList` (horizontal bars with labels and values),
   `ColumnChart` (vertical bars for age), `LineChart` (2 series, crosshair tooltip, legend),
   `ChartCard` (title, description, Table toggle). Colours: validated reference slots
   blue `#257de0`/`#338ced` and orange `#f47230`/`#e76624` (light/dark, validated on `#ffffff` and
   `#261446`); light orange is under 3:1 so values are always printed and a table view exists.
5. **Pages**: `ShopkeeperDashboard` gets an "Audience" section with range tabs; admin overview gets
   a "Platform activity" section. Profile form gets the photo uploader, new fields and a meter.
6. **Seed**: deterministic random (`random.Random(16)`), customers 7–156 with areas from the demo
   shop areas; each makes 5–40 events over 90 days, weighted towards shops in their interests.

## Project Structure

```text
backend/
├── alembic/versions/…_profile_details.py
├── app/models/user.py                 # new columns
├── app/schemas/__init__.py            # profile fields, insights models
├── app/users/photos.py                # save / delete / path
├── app/insights.py                    # aggregate queries
├── app/api/routes/auth.py             # photo upload/remove
├── app/api/routes/users.py            # GET photo
├── app/api/routes/insights.py         # shopkeeper + admin insights
├── scripts/seed.py                    # rich demo customers + activity
└── tests/test_profile_and_insights.py

frontend/src/
├── components/charts/*.tsx
├── components/insights/audience-insights.tsx, admin-insights.tsx
├── components/profile-form.tsx, user-avatar.tsx
└── lib/types.ts
```
