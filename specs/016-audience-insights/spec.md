# Feature Specification: Rich customer profiles and audience insights with charts

**Feature Branch**: `016-audience-insights`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description (phase 2 of 3): "The insights pages need graphs and charts, the
shopkeeper insights page too, with every detail: which gender views more, age groups and so on, in
detail. Customers get the option to add these details. Customers can change their profile photo and
add many details. Add dummy data for all of it."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A customer fills in a rich profile (Priority: P1)

A customer opens Profile and, besides name, phone, city and area, can add: profile photo (upload,
change, remove), gender (Female, Male, Non-binary, Prefer not to say), date of birth, interests (up
to 5 of the shop categories), preferred language (English, हिंदी, ગુજરાતી) and a short bio. A
completeness meter shows how much is filled in. Every new field is optional.

**Why this priority**: The audience charts need these details; customers need a reason and a place
to give them.

**Independent Test**: Log in as a customer, upload a photo, choose Female, 2001-05-14, interests
Fashion and Food, Gujarati; reload: everything is kept, the header avatar shows the photo, the meter
reads 100%.

**Acceptance Scenarios**:

1. **Given** the profile page, **When** the customer uploads a JPEG, PNG or WebP under 3 MB, **Then** it becomes their avatar everywhere (header, menu, profile) and its camera/GPS metadata is removed.
2. **Given** a file that is not an image or is over 3 MB, **When** they upload it, **Then** they see why it was refused and the old photo stays.
3. **Given** a date of birth making them younger than 13 or in the future, **When** they save, **Then** they see "Enter a real date of birth (13 or older)".
4. **Given** 6 interests chosen, **When** they try a sixth, **Then** it can't be picked and a hint says up to 5.
5. **Given** they choose "Prefer not to say", **When** shops look at charts, **Then** they are counted under "Not said".

---

### User Story 2 - A shopkeeper sees who their audience is (Priority: P1)

The shopkeeper's **Insights** page leads with a date range (7, 30, 90 days) and shows, for that
range: headline numbers (people reached, offer views, reel views, likes, saves) with change against
the previous period; a line chart of offer views and reel views per day; bar charts of the audience
by gender, age group (18–24, 25–34, 35–44, 45–54, 55+, Not said), area (top 8), interests and
preferred language; and the top offers and reels by views. Every chart has a table view.

**Independent Test**: Seed data, log in as shopkeeper1, open Insights: every chart has data; switch
to 7 days: all numbers and charts change together.

**Acceptance Scenarios**:

1. **Given** a range, **When** the shopkeeper changes it, **Then** all numbers and charts on the page use the same range.
2. **Given** fewer than 5 people reached in the range, **When** the page loads, **Then** the audience breakdowns say "Not enough people yet to show a breakdown" (protects individuals), while totals and the daily chart still show.
3. **Given** a chart, **When** the user hovers or focuses a bar or day, **Then** a tooltip gives the exact value; **When** they press "Table", **Then** the same numbers show as a table.
4. **Given** dark mode, **When** the page loads, **Then** charts use their dark colours and stay readable.

---

### User Story 3 - The admin sees the platform audience (Priority: P2)

The admin **Overview** gains the same range picker and charts for the whole platform: new signups
per day by role, activity per day (offer and reel views), customers by gender, age group, city and
interests.

**Acceptance Scenarios**:

1. **Given** the admin overview, **When** it loads, **Then** platform charts show alongside the existing counts.
2. **Given** a non-admin, **When** they call the admin insights API, **Then** they get 403.

---

### User Story 4 - Demo data that makes the charts real (Priority: P1)

The seed adds rich profiles for every demo customer and about 150 more demo customers across
Ahmedabad's areas with a realistic spread of gender, age, interests and language, and spreads their
offer views, reel views, likes and saves over the last 90 days, so every shop's charts have data.

### Edge Cases

- A customer with no date of birth or gender: counted under "Not said".
- A deleted or deactivated customer: their past activity is not counted in breakdowns.
- A shop with no activity in the range: zero totals, empty-state charts, no errors.
- The photo upload fails half way: the old photo stays; no orphan files remain.
- Very long bio or many interests: limited to 160 characters and 5 interests by the server.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to set optional gender, date of birth, interests (≤ 5 category slugs), preferred language (en, hi, gu) and bio (≤ 160 characters).
- **FR-002**: Users MUST be able to upload (JPEG/PNG/WebP, ≤ 3 MB), replace and remove a profile photo; the server MUST re-encode it to a 512 px square JPEG without metadata.
- **FR-003**: Profile photos MUST be served only to logged-in users.
- **FR-004**: `GET /api/shopkeeper/insights?days=7|30|90` MUST return totals, previous-period totals, a daily series and audience breakdowns (gender, age group, area, interests, language) for the caller's shop only, plus top offers and reels.
- **FR-005**: The audience is the distinct active customers who viewed an offer, viewed a reel, liked a reel or saved the shop, a reel or an offer of the shop in the range.
- **FR-006**: Breakdowns MUST be withheld (`enough: false`) when the audience is under 5 people.
- **FR-007**: `GET /api/admin/insights?days=…` MUST return platform-wide signups per day by role, activity per day and customer breakdowns (gender, age group, city, interests).
- **FR-008**: Charts MUST have tooltips on hover and focus, visible value labels, a table view, a legend when they show 2+ series, and validated light and dark colours.
- **FR-009**: The seed MUST create demo profile details and activity as in US4.

### Key Entities

- **User**: gains `gender`, `date_of_birth`, `interests` (list of category slugs), `preferred_language`, `bio`, `photo_file`.
- **Insights** (computed): range, totals, previous totals, daily points, breakdown buckets `{key, label, count}`.

## Success Criteria *(mandatory)*

- **SC-001**: A customer can complete their profile in under 2 minutes.
- **SC-002**: The insights page loads in under 1 second for a seeded shop.
- **SC-003**: 0 charts rely on colour alone (labels or legend on every chart).
- **SC-004**: All backend tests pass, with new tests for profile fields, photo upload and both insights endpoints (including the under-5 rule and role checks).

## Assumptions

- Age groups follow common marketing bands; under-18 users (13–17) are folded into "Under 18".
- Photos are stored on our own server in the media folder, like reels.
- Shopkeepers already see viewer names and areas (spec 003); the new breakdowns add counts only, never names with gender or age.
- Demo customers get details but no face photos (we don't use pictures of real people); they show colourful initials avatars.
