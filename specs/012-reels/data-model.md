# Data model: Reels

## reels (changed)

| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| shop_id | FK shops, cascade | |
| offer_id | FK offers, SET NULL | must be same shop and live when attached |
| status | enum `reel_status`: processing, live, failed, hidden | default processing; existing rows → live |
| video_file | varchar(80) null | file name inside `MEDIA_DIR/reels` (was `video_url`) |
| thumbnail_file | varchar(80) null | (was `thumbnail_url`) |
| duration_seconds | numeric(5,1) null | |
| caption | varchar(300) null | |
| error | varchar(200) null | why processing failed |
| views, likes, comments_count, shares | int ≥ 0 | counters |
| hidden_by_id | FK users SET NULL | admin who hid it |
| hidden_at | timestamptz null | |
| created_at, updated_at | timestamptz | |

State transitions: `processing → live | failed`; `live → hidden` (admin); `hidden → live` (admin restore). Delete allowed in any state (owner).

## reel_products (new)

`reel_id` FK cascade, `item_id` FK catalog_items cascade, `position` int; PK (reel_id, item_id). Max 5 per reel (checked in API). Item must belong to the reel's shop.

## reel_likes (new)

`reel_id`, `user_id` (FK cascade), `created_at`; PK (reel_id, user_id).

## reel_views (new)

`reel_id`, `user_id`, `created_at`; PK (reel_id, user_id) → one view per customer.

## reel_comments (new)

| Column | Notes |
|---|---|
| id PK | |
| reel_id FK cascade | indexed |
| user_id FK cascade | author (customer, or the shop's owner for replies) |
| parent_id FK reel_comments cascade, null | only one level: a reply's parent must be top-level |
| body varchar(300) | 1–300 chars after trim |
| created_at | |

## reel_reports (new)

| Column | Notes |
|---|---|
| id PK | |
| reel_id FK cascade, user_id FK cascade | UNIQUE (reel_id, user_id) |
| reason enum `report_reason`: spam, wrong_offer, inappropriate, fake_shop, other | |
| note varchar(300) null | required when reason = other |
| status enum `report_status`: open, dismissed, resolved | default open |
| reviewed_by_id FK users SET NULL, reviewed_at | |
| created_at | |

## saves (unchanged)

Existing `reel_id` column is used for saved reels.
