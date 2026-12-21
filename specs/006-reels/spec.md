# Feature Specification: Reels (shopkeeper upload, customer feed, comments, reports)

**Feature Branch**: `012-reels`

**Created**: 2026-12-18

**Status**: Implemented

**Input**: User description: "Instagram-style reels. Shopkeepers upload reels and attach an offer and products. Customers only explore (no customer uploads for now): like, save, share and comment. Report option on reels. Videos stored and managed on our own server (no Cloudinary or other cloud media service). Dummy reels for the demo."

## Clarifications

### Session 2026-12-18

- Q: Can customers post reels? → A: No. For now customers only explore reels; only shopkeepers post.
- Q: Video limits? → A: Small files but longer length for the demo: up to 90 seconds and 50 MB per upload.
- Q: Processing after upload? → A: The server compresses every video to a phone-friendly size and makes a cover picture automatically.
- Q: Feed look? → A: Full-screen vertical swipe, auto-play, action buttons on the side (like Instagram).
- Q: Customer actions? → A: Like, Save, Share and Comment.
- Q: Report flow? → A: Reports go to an admin queue only; no auto-hide. Admin decides.
- Q: What can a shopkeeper attach? → A: At most one live offer and several products from their own catalog.
- Q: Dummy reels? → A: Generated on our own machine by the seed (no downloads).
- Q: Feed order? → A: Nearby shops first, then newest, with a category filter.
- Q: Comment rules? → A: Shopkeeper can delete comments on their reels and reply to them (reply shows the shop name).
- Q: Storage? → A: A git-ignored media folder inside the backend, path changeable in settings.
- Q: Shopkeeper insights? → A: Per-reel and total views (one customer = one view), likes, saves, comments and shares.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Shopkeeper uploads a reel with an offer and products (Priority: P1)

A shopkeeper opens **Reels → New reel**, picks a short video from their phone, writes a caption,
optionally attaches one of their live offers and up to 5 products from their catalog, and posts it.
They see "Processing…" for a moment, then the reel is live and appears in their reel list with a
cover picture.

**Why this priority**: Without reels there is nothing for customers to watch. This is the core of
the feature and of the shopkeeper's free promotion.

**Independent Test**: Log in as a shopkeeper, upload a 20-second phone video with a caption, an
offer and two products; the reel shows in "My reels" as live with a cover picture and the attached
offer and products.

**Acceptance Scenarios**:

1. **Given** a shopkeeper with a set-up shop, **When** they upload a 40-second, 30 MB video with a caption, **Then** the reel is saved, shows "Processing", and becomes "Live" with a cover picture once ready.
2. **Given** an upload of 2 minutes or 80 MB, **When** they post, **Then** it is refused with a clear message stating the limit (90 seconds, 50 MB) and nothing is stored.
3. **Given** a file that is not a video (for example a PDF renamed to .mp4), **When** they post, **Then** it is refused with "This file is not a supported video".
4. **Given** the shopkeeper has two live offers and one ended offer, **When** they choose an offer to attach, **Then** only the two live offers are offered.
5. **Given** a product from another shop, **When** a request tries to attach it, **Then** the server refuses it.
6. **Given** a live reel, **When** the shopkeeper edits the caption, offer or products, **Then** the change shows at once; **When** they delete the reel, **Then** it disappears everywhere and its video and cover files are removed from the server.

---

### User Story 2 - Customer explores the reel feed (Priority: P1)

A customer opens **Reels** and swipes up and down through full-screen reels that play
automatically. Reels from shops near them come first, newest first within the same distance band.
Each reel shows the shop name, distance, caption, an offer badge if the attached offer is still
live, and product chips. Tapping the shop opens the shop page; tapping the offer or a product opens
its details.

**Why this priority**: This is the customer value: see what nearby shops sell, with fresh offers,
in one place.

**Independent Test**: Log in as a customer with a location set, open Reels, swipe through 5 reels;
the first ones are from the nearest shops, videos play, offer badges and product chips open the
right details.

**Acceptance Scenarios**:

1. **Given** live reels from shops 1 km and 8 km away, **When** a customer opens the feed, **Then** the 1 km shop's reel comes first.
2. **Given** a reel whose attached offer ended yesterday, **When** a customer views it, **Then** the reel still plays but no offer badge is shown.
3. **Given** the category filter "Shoes", **When** applied, **Then** only reels from shoe shops are shown.
4. **Given** a customer with no location, **When** they open the feed, **Then** reels are shown newest first and a prompt invites them to share their location.
5. **Given** a reel is still processing or hidden by an admin, **Then** it never appears in the customer feed or on the shop page.
6. **Given** the customer swipes to a new reel, **Then** the previous one pauses and the new one plays muted by default, with a tap to unmute; with reduced motion on, nothing auto-plays.

---

### User Story 3 - Customer likes, saves, shares and comments (Priority: P2)

On any reel the customer can tap Like (heart), Save, Share (phone share sheet or copy link) and
Comments. In comments they read others' comments and shop replies, and add their own.

**Why this priority**: Engagement makes the feed useful and gives shopkeepers feedback, but the feed
works without it.

**Independent Test**: As a customer, like, save and share a reel and post a comment; counts go up
by one, the reel appears on the Saved list, and the comment shows with the customer's name.

**Acceptance Scenarios**:

1. **Given** a reel the customer has not liked, **When** they tap Like, **Then** the like count goes up by 1; tapping again removes the like. A customer can like a reel at most once.
2. **Given** a reel, **When** the customer taps Save, **Then** it is saved; tapping again unsaves it.
3. **Given** a reel, **When** the customer taps Share, **Then** the phone's share sheet opens (or the link is copied) and the share is counted.
4. **Given** a comment of 1–300 characters, **When** posted, **Then** it shows at the top of the comments with the customer's name and time.
5. **Given** an empty or 301-character comment, **When** posted, **Then** it is refused with a message next to the field.
6. **Given** a customer's own comment, **When** they delete it, **Then** it is removed.

---

### User Story 4 - Customer reports a reel; admin reviews reports (Priority: P2)

A customer taps **Report** on a reel, picks a reason (Spam, Wrong or fake offer, Inappropriate
content, Not a real shop, Other with a short note) and sends it. The admin sees all open reports
in a **Reports** queue, watches the reel, and either dismisses the report or hides the reel.

**Why this priority**: Keeps the platform safe and trustworthy; needed before real users post.

**Independent Test**: As a customer report a reel as "Spam"; as admin open Reports, see it with
the reason and reporter, hide the reel; the reel disappears from the customer feed.

**Acceptance Scenarios**:

1. **Given** a customer, **When** they report a reel with a reason, **Then** the report is stored and they see "Thanks, our team will review this".
2. **Given** the same customer reports the same reel again, **Then** they are told they have already reported it.
3. **Given** open reports, **When** the admin opens Reports, **Then** they see each reported reel with its report count, reasons, reporters and dates, open reports first.
4. **Given** the admin hides a reel, **Then** it disappears from customer views at once, all its open reports are marked resolved, and the shopkeeper sees it as "Hidden by admin".
5. **Given** the admin dismisses the reports, **Then** the reel stays live and its reports are marked dismissed.
6. **Given** a hidden reel, **When** the admin restores it, **Then** it is live again.
7. Reporting never hides a reel automatically; only an admin can hide it.

---

### User Story 5 - Shopkeeper manages comments and sees reel insights (Priority: P3)

The shopkeeper opens a reel's comments, replies to a customer (reply shows the shop name and
"Shop" label) or deletes an unwanted comment. On Insights they see, per reel and in total, views,
likes, saves, comments and shares.

**Why this priority**: Useful for the shopkeeper, but the reel feature works without it.

**Independent Test**: As a shopkeeper reply to one comment and delete another; as the customer see
the reply and not the deleted comment; Insights counts match the actions done.

**Acceptance Scenarios**:

1. **Given** a customer comment on the shopkeeper's reel, **When** the shopkeeper replies, **Then** the reply appears under that comment marked as the shop.
2. **Given** a comment on their reel, **When** the shopkeeper deletes it, **Then** it and its replies are removed.
3. **Given** a comment on another shop's reel, **When** a shopkeeper tries to delete it, **Then** the server refuses.
4. **Given** one customer watched a reel 5 times, **Then** views counts 1 for that customer.

---

### User Story 6 - Demo reels are ready after seeding (Priority: P3)

After running the seed on a fresh database, demo shops already have reels with real playable
videos, captions, offers, products, likes and comments, so the feed looks alive in a demo without
uploading anything.

**Why this priority**: Needed for the hackathon demo, not for real users.

**Independent Test**: Reset and seed the database, log in as a customer, open Reels; at least 20
reels from different shops play.

**Acceptance Scenarios**:

1. **Given** a fresh seed, **Then** at least 20 live demo reels exist across at least 10 shops, each with a playable video and cover picture made on the local machine without any download.
2. **Given** the seed is run twice, **Then** no duplicate reels or video files are created.

### Edge Cases

- Upload interrupted or the server fails while processing → the reel is marked "Failed" with a message; the shopkeeper can delete it and try again; no half files stay on the server.
- Shopkeeper deletes an attached offer or product → the reel stays live without it.
- A shop's owner is deactivated → its reels no longer appear to customers.
- Two quick taps on Like → counted once.
- Very slow network → cover picture shows while the video loads; the next reel's video is loaded ahead.
- Phone seeks inside a long video → playback jumps without downloading the whole file.
- A customer who is not logged in opens a shared reel link → they are asked to log in, then land on that reel.
- Comment text with HTML or script → shown as plain text.
- Video in portrait, landscape or square → shown fully, centred on a dark background; portrait fills the screen.
- Disk running low or a file missing on the server → that reel shows "Video unavailable" instead of breaking the feed.

## Requirements *(mandatory)*

### Functional Requirements

**Upload and manage (shopkeeper)**

- **FR-001**: Only a shopkeeper with a set-up shop MUST be able to create reels, and only for their own shop. Customers and admins cannot upload.
- **FR-002**: The system MUST accept MP4, MOV and WebM videos up to 50 MB and up to 90 seconds, and refuse anything else with a clear message, checking the real file content, not only its name.
- **FR-003**: The system MUST compress every accepted video to a phone-friendly format (at most 720p) and create a cover picture, on our own server; the original upload is deleted after processing.
- **FR-004**: A reel MUST have a status: Processing, Live, Failed, or Hidden by admin. Only Live reels are shown to customers.
- **FR-005**: A reel MUST have an optional caption of up to 300 characters.
- **FR-006**: A reel MAY have at most one attached offer, which MUST belong to the same shop and be live when attached; customers see the offer only while it is live.
- **FR-007**: A reel MAY have up to 5 attached products, all from the same shop's catalog.
- **FR-008**: The shopkeeper MUST be able to list, edit (caption, offer, products) and delete their reels; deleting removes the video and cover files from the server.
- **FR-009**: Video and cover files MUST be stored in a server folder whose location is a setting, kept out of version control, and MUST never be sent to an outside media service.

**Feed (customer)**

- **FR-010**: Customers MUST see a full-screen, vertical, swipeable feed of Live reels that auto-plays the visible reel muted, pauses others, and respects reduced-motion settings.
- **FR-011**: When the customer's location is known, the feed MUST order reels by shop distance (nearest first), then newest; otherwise newest first.
- **FR-012**: The feed MUST support a category filter and load more reels as the customer scrolls.
- **FR-013**: Each reel MUST show shop name and distance (when known), caption, live offer badge, product chips, and like/comment/save/share/report buttons with counts.
- **FR-014**: Videos MUST stream so that playback starts before the whole file downloads and seeking works on phones.
- **FR-015**: A shop page MUST show that shop's Live reels; tapping one opens the same player at that reel.
- **FR-016**: Each reel MUST have its own link that opens the player at that reel.

**Engagement**

- **FR-017**: A customer MUST be able to like/unlike a reel, at most one like per customer per reel.
- **FR-018**: A customer MUST be able to save/unsave a reel, and saved reels appear in their saved items.
- **FR-019**: Sharing MUST use the device share sheet when available, otherwise copy the link, and each share is counted.
- **FR-020**: A view MUST be counted once per customer per reel.
- **FR-021**: Customers MUST be able to post comments of 1–300 characters and delete their own; comments show author name and time, newest first, and are always shown as plain text.
- **FR-022**: A shopkeeper MUST be able to reply to comments on their own reels (marked as the shop) and delete any comment on their own reels.

**Reports and moderation**

- **FR-023**: A customer MUST be able to report a reel once, with a reason (Spam, Wrong or fake offer, Inappropriate content, Not a real shop, Other) and an optional note up to 300 characters (required for Other).
- **FR-024**: Admins MUST have a Reports queue grouping reports by reel, open first, with counts, reasons, reporters and dates, and the reel playable in place.
- **FR-025**: Admins MUST be able to hide a reel, restore a hidden reel, and dismiss reports; hiding or dismissing resolves that reel's open reports and records which admin did it and when.
- **FR-026**: Reports MUST never hide a reel automatically.
- **FR-027**: Every action above MUST be checked on the server for the caller's role and ownership.

**Insights and demo data**

- **FR-028**: Shopkeeper Insights MUST show per-reel and total views, likes, saves, comments and shares.
- **FR-029**: The seed MUST create at least 20 demo reels across at least 10 demo shops with videos and cover pictures generated locally, plus demo likes, saves and comments, and MUST not duplicate them when run again.

### Key Entities

- **Reel**: a shop's short video. Shop, caption, status, video file, cover picture, length, attached offer (optional), attached products (0–5), counts of views, likes, comments and shares, created and updated times.
- **Reel product**: link between a reel and one product of the same shop.
- **Reel like**: one customer liking one reel.
- **Reel view**: one customer having viewed one reel (unique).
- **Reel comment**: text by a customer, or a reply by the shop to a comment; reel, author, optional parent comment, time.
- **Reel report**: one customer reporting one reel; reason, note, status (Open, Dismissed, Resolved), reviewed by admin, review time.
- **Saved item** (existing): now also used for saved reels.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A shopkeeper can post a reel with an offer and two products in under 2 minutes from opening "New reel".
- **SC-002**: A 60-second, 40 MB phone video is live within 1 minute of upload on the demo laptop, and its stored size is at most half the uploaded size.
- **SC-003**: On a phone over home Wi-Fi, a reel starts playing within 2 seconds of swiping to it.
- **SC-004**: 100% of refused uploads (too long, too big, not a video) show a message explaining why.
- **SC-005**: A customer never sees a hidden, processing or failed reel, or an ended offer badge, in any test.
- **SC-006**: An admin can find and hide a reported reel in under 30 seconds from opening Reports.
- **SC-007**: After a fresh seed, at least 20 demo reels play without uploading anything and without internet access.

## Assumptions

- Only shopkeepers post reels in this version; customer-posted reels are out of scope.
- Reels never expire on their own; only the attached offer badge disappears when the offer ends.
- Comment reports, auto-hide, turning comments off, music, filters, editing or trimming video in the app, and viewer lists are out of scope.
- The customer's location comes from the existing nearby shops map feature (spec 004).
- Products come from the existing shop catalog (spec 005); offers from spec 002.
- The backend computer has enough disk for demo use (about 200 MB of reels); no storage quota per shop in this version.
- The video tool used for compression is bundled with the backend's own dependencies, so no separate install is needed.
- Videos are served by our own backend, only to logged-in users.
