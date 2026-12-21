# Tasks: Rich customer profiles and audience insights with charts

## Phase 1: Foundation

- [x] T001 User columns + Alembic migration (gender, date_of_birth, interests, preferred_language, bio, photo_file)
- [x] T002 Schemas: profile fields with validation on `ProfileUpdateIn`, `UserOut` incl. `photo_url`

## Phase 2: US1 Rich profile (P1)

- [x] T003 `app/users/photos.py` (sniff, ffmpeg re-encode, delete); upload/remove routes; GET photo route
- [x] T004 Frontend types; `UserAvatar` component used in header, menu and profile
- [x] T005 Profile form: photo uploader, gender, date of birth, interests (≤5), language, bio, completeness meter

## Phase 3: US2 Shopkeeper audience (P1)

- [x] T006 `app/insights.py` shop queries; `GET /api/shopkeeper/insights`
- [x] T007 Chart components (`ChartCard`, `BarList`, `ColumnChart`, `LineChart`) with tooltips and table view
- [x] T008 Audience section on the shopkeeper Insights page with range tabs

## Phase 4: US3 Admin (P2)

- [x] T009 Platform queries; `GET /api/admin/insights`
- [x] T010 Platform activity section on the admin overview

## Phase 5: US4 Demo data (P1)

- [x] T011 Seed: details for customers 1–6, customers 7–156, 90 days of activity

## Phase 6: Polish

- [x] T012 Tests `tests/test_profile_and_insights.py`
- [x] T013 Docs and specs/README; tsc, lint, build; browser check light/dark, phone/desktop
