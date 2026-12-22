# Tasks: Login, logout and role-based access

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Status**: All tasks done (2026-12-17)

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task belongs to (US1–US6)

## Phase 1: Setup

- [X] T001 Create `.gitignore`, `.env.example` (`change-me` placeholders) and local `.env` at the repo root
- [X] T002 [P] Write `database/lib.ps1`, `database/create-database.ps1` and `database/reset-database.ps1`
- [X] T003 [P] Create the FastAPI project in `backend/` with uv and its dependencies
- [X] T004 [P] Create the Next.js 16 app in `frontend/` with Tailwind CSS and shadcn/ui

## Phase 2: Foundational

- [X] T005 Settings from the root `.env` in `backend/app/core/config.py`
- [X] T006 Argon2 hashing and JWT helpers in `backend/app/core/security.py`
- [X] T007 Models: User, Category, Shop, Offer, Reel, Save, RefreshToken in `backend/app/models/`
- [X] T008 Initial Alembic migration in `backend/alembic/versions/`
- [X] T009 `get_current_user` and `require_roles` in `backend/app/api/deps.py`
- [X] T010 [P] Next.js rewrite of `/api/*` and root `.env` loading in `frontend/next.config.ts`
- [X] T011 [P] Theme tokens (orange + blue palette, dark mode) in `frontend/src/app/globals.css`
- [X] T012 [P] API client with one-time refresh in `frontend/src/lib/api.ts`

## Phase 3: US1 + US3 + US4 - Login, signup, logout (P1) 🎯 MVP

- [X] T013 [US1] `/api/auth/login`, `/refresh`, `/logout`, `/me` in `backend/app/api/routes/auth.py`
- [X] T014 [US3] `/api/auth/register` (customer or merchant only)
- [X] T015 [P] [US1] Login page with demo-account shortcuts in `frontend/src/components/auth/login-form.tsx`
- [X] T016 [P] [US3] Signup page with role cards in `frontend/src/components/auth/signup-form.tsx`
- [X] T017 [US4] Logout from sidebar and account menu in `frontend/src/components/app-shell.tsx`
- [X] T018 [US1] Auth tests in `backend/tests/test_auth.py`

## Phase 4: US2 - Role-based access (P1)

- [X] T019 [US2] Page guard by role in `frontend/src/proxy.ts`
- [X] T020 [P] [US2] "No access" page in `frontend/src/app/forbidden/page.tsx`
- [X] T021 [US2] Role tests (401/403 for every role and endpoint) in `backend/tests/test_rbac.py`

## Phase 5: US5 - Admin user management (P2)

- [X] T022 [US5] `/api/admin/stats`, `/api/admin/users` list, create and update in `backend/app/api/routes/admin.py`
- [X] T023 [P] [US5] Admin overview in `frontend/src/components/admin/admin-overview.tsx`
- [X] T024 [P] [US5] Users page (filter, search, activate, role change, new admin) in `frontend/src/components/admin/user-management.tsx`

## Phase 6: US6 - Role dashboards and profile (P2)

- [X] T025 [US6] Merchant and customer dashboard APIs in `backend/app/api/routes/dashboards.py`
- [X] T026 [P] [US6] Merchant insights in `frontend/src/components/merchant/merchant-dashboard.tsx`
- [X] T027 [P] [US6] Customer home in `frontend/src/components/customer/customer-dashboard.tsx`
- [X] T028 [P] [US6] Profile page for all roles in `frontend/src/components/profile-form.tsx`

## Phase 7: Polish

- [X] T029 Dummy data (1 admin, 4 merchants with shops, 6 customers) in `backend/scripts/seed.py`
- [X] T030 [P] Landing page in `frontend/src/app/page.tsx`
- [X] T031 [P] Setup guide in `docs/SETUP.md`; project summary in `README.md`
- [X] T032 Verify: `uv run pytest` (28 passed), `tsc`, `npm run lint`, `npm run build`, and an end-to-end check of login, role redirects and logout for all three roles
- [X] T033 [US3] One signup form per role, with a line to switch, on the website and in the app
