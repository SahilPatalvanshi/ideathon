# Feature Specification: Login, logout and role-based access

**Feature Branch**: `001-auth-role-access`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "Create a login and logout and role-based access system with 3 roles: admin, merchant, customer. FastAPI backend, Next.js frontend, PostgreSQL created by a PowerShell script, no Django admin panel, great UI/UX, and some dummy users."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Log in and land on my own dashboard (Priority: P1)

A seeded or existing user enters their email and password and lands on the dashboard for their
role: admins on `/admin`, merchants on `/merchant`, customers on `/customer`.

**Why this priority**: Nothing else in the app works without a session and a role.

**Independent Test**: Log in as `admin@example.com`, `merchant1@example.com` and
`customer1@example.com`; each lands on a different dashboard.

**Acceptance Scenarios**:

1. **Given** a valid account, **When** the user logs in, **Then** they land on their role's dashboard.
2. **Given** a wrong password or unknown email, **When** the user logs in, **Then** they see "Wrong email or password" and the email they typed stays in the form.
3. **Given** a deactivated account, **When** the user logs in, **Then** they are told the account is deactivated.
4. **Given** a logged-out user opens `/admin?x=1`, **When** they log in as admin, **Then** they return to `/admin?x=1`.

---

### User Story 2 - Each role only sees its own area (Priority: P1)

A user can open only the pages and API endpoints of their own role.

**Why this priority**: Merchant data and admin tools must never reach the wrong people.

**Independent Test**: As a customer, open `/admin` and call `/api/admin/stats`.

**Acceptance Scenarios**:

1. **Given** a customer, **When** they open `/admin` or `/merchant`, **Then** they see the "This page isn't for your account" page.
2. **Given** a customer, **When** they call an admin or merchant API, **Then** the API answers 403.
3. **Given** no session, **When** anyone calls a protected API, **Then** it answers 401; protected pages redirect to `/login?next=…`.
4. **Given** a signed-in user, **When** they open `/login` or `/signup`, **Then** they go to their own dashboard.

---

### User Story 3 - Sign up as a customer or merchant (Priority: P1)

A new visitor creates an account, choosing "I'm shopping" (customer) or "I own a shop" (merchant),
and is signed in straight away.

**Why this priority**: Both sides of the marketplace need a way in.

**Independent Test**: Sign up with a new email as each role; land on the matching dashboard.

**Acceptance Scenarios**:

1. **Given** the signup form of one role, **When** the user submits valid details, **Then** the account is created and they are signed in.
   The form shows only the role of the link that opened it (customer when the link names none). A line at the
   end, "Join as a Merchant instead" or "Join as a Customer instead", switches the form and keeps what was typed.
2. **Given** an email already in use (any letter case), **When** they sign up, **Then** they see "An account with this email already exists".
3. **Given** a password without a letter or number, or shorter than 8, **When** they submit, **Then** the error shows next to the password field.
4. **Given** any request that asks for the `admin` role, **When** it reaches the API, **Then** it is rejected.

---

### User Story 4 - Log out everywhere it matters (Priority: P1)

A user logs out from the sidebar or the account menu.

**Independent Test**: Log in, log out, press Back, try the old refresh token.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they log out, **Then** both cookies are cleared, the refresh token is revoked on the server, and they see "You've been logged out".
2. **Given** a logged-out browser, **When** the user presses Back to a dashboard, **Then** they are sent to login.

---

### User Story 5 - Admin manages users (Priority: P2)

An admin sees platform stats and manages accounts without the Django admin panel.

**Independent Test**: As admin, deactivate `customer2`, then try to log in as `customer2`.

**Acceptance Scenarios**:

1. **Given** the admin overview, **Then** it shows users by role, new sign-ups this week, shops, reels, and active and expired offers.
2. **Given** the users page, **When** the admin filters by role or searches name, email or area, **Then** the list updates (10 per page).
3. **Given** a user, **When** the admin deactivates them or changes their role, **Then** every session of that user ends at once.
4. **Given** the admin's own row, **Then** they cannot deactivate or demote themselves.
5. **Given** a merchant who owns a shop, **When** the admin changes their role, **Then** it is refused with a clear message.
6. **Given** the "New admin" dialog, **When** the admin submits valid details, **Then** a new admin account exists.

---

### User Story 6 - Role dashboards with real data (Priority: P2)

- **Merchant insights:** shop card (category, address, hours, phone, Instagram, Open in Google Maps), reel views, likes and saves, how many customers saved the shop, reels, and live and ended offers.
- **Customer home:** categories with shop counts, live offers (best discount first), latest reels with offer badges, saved counts.
- **Profile (all roles):** edit name, phone and area.

**Acceptance Scenarios**:

1. **Given** a merchant without a shop, **Then** the dashboard shows "Your shop isn't set up yet" instead of empty numbers.
2. **Given** an expired offer attached to a reel, **Then** customers don't see its badge.

### Edge Cases

- An expired access token with a valid refresh token: the proxy or the API client refreshes once and the user doesn't notice.
- A reused (already rotated) refresh token: every session of that user is revoked.
- A tampered token, or a refresh token sent as an access token: rejected with 401.
- `?next=` pointing to another site (`//evil.com`) or another role's page: ignored.
- The backend is down: forms show "The server is not responding" and keep the typed values.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support exactly three roles: admin, merchant, customer; each user has one.
- **FR-002**: Users MUST be able to sign up as customer or merchant with name, email, password, and optional phone and area. Admin signup MUST be impossible.
- **FR-003**: Login MUST use email (case-insensitive) and password; passwords MUST be hashed (Argon2id).
- **FR-004**: Sessions MUST use a 15-minute access token and a 7-day rotating refresh token in httpOnly cookies.
- **FR-005**: Logout MUST revoke the refresh token on the server and clear both cookies.
- **FR-006**: Every protected API MUST check the role on the server and return 401 (no session) or 403 (wrong role).
- **FR-007**: Protected pages MUST redirect to login or to the "no access" page before rendering.
- **FR-008**: Admins MUST be able to list, filter, search, activate, deactivate and change the role of users, and create admins.
- **FR-009**: Deactivating a user or changing their role MUST end their sessions immediately.
- **FR-010**: A PowerShell script MUST create the database user and databases from the repo-root `.env`, and be safe to run again.
- **FR-011**: A seed script MUST create dummy admins, merchants (with shops, reels, offers) and customers (with saves), and be safe to run again.
- **FR-012**: No password may be committed; `.env.example` MUST use `change-me`.

### Key Entities

- **User**: email, name, phone, area, role, active flag, last login.
- **Refresh token**: one per issued session token; can be revoked.
- **Category**: name, slug, icon.
- **Shop**: one per merchant; name, description, hours, category, address, area, map position, phone, Instagram, Google Maps link.
- **Offer**: belongs to a shop; title, discount %, start and end date.
- **Reel**: belongs to a shop; video, caption, views, likes, optional attached offer.
- **Save**: a customer saving exactly one shop, reel or offer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each seeded role can log in and reach its dashboard in under 10 seconds.
- **SC-002**: 100% of cross-role API calls are refused (covered by `backend/tests/test_rbac.py`).
- **SC-003**: After logout, the old session can't be used for any request.
- **SC-004**: A new developer can go from clone to logged-in using only `docs/SETUP.md`.

## Assumptions

- One city for dummy data (Ahmedabad areas); real location search comes later.
- Email can't be changed and there is no password reset yet.
- Reel videos are placeholders until uploads are built.
