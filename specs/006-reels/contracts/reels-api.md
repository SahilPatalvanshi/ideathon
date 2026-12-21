# Reels API (spec 006)

All routes are under `/api`, need the session cookie, and check the role on the server.

## ReelOut (shared shape)

```json
{
  "id": 7, "status": "live", "caption": "New sneakers", "error": null,
  "video_url": "/api/reels/7/video", "thumbnail_url": "/api/reels/7/thumbnail",
  "duration_seconds": 14.0, "created_at": "…",
  "shop_id": 3, "shop_name": "Step Up Shoes",
  "shop": {"id": 3, "name": "Step Up Shoes", "area": "Satellite", "logo_url": null, "category": {"slug": "fashion", "name": "Fashion"}},
  "distance_m": 850,
  "offer": { …OfferOut… } | null,
  "products": [{"id": 11, "name": "Running shoe", "price_type": "fixed", "price": 1999.0}],
  "views": 120, "likes": 30, "saves": 4, "comments": 6, "shares": 2,
  "liked": false, "saved": true, "reported": false
}
```

Customers never get `offer` unless it is live today, and never get a reel whose status is not `live` or whose shop owner is inactive.

## Media

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/reels/{id}/video` | any logged-in | 206 with `Range`; customer only if visible; owner and admin always |
| GET | `/reels/{id}/thumbnail` | any logged-in | JPEG |

## Shopkeeper

| Method | Path | Body | Result |
|---|---|---|---|
| GET | `/shopkeeper/reels` | | `ReelOut[]` newest first, all statuses |
| POST | `/shopkeeper/reels` | multipart: `video` (file), `caption?`, `offer_id?`, `product_ids?` (comma list) | 202 `ReelOut` (status processing). 400 no shop; 413 > 50 MB; 415 not a video; 422 too long / bad offer / bad products |
| GET | `/shopkeeper/reels/{id}` | | `ReelOut` (404 if not own) |
| PATCH | `/shopkeeper/reels/{id}` | `{caption?, offer_id?, product_ids?}` (null clears offer) | `ReelOut` |
| DELETE | `/shopkeeper/reels/{id}` | | 204, files removed |
| GET | `/shopkeeper/reels/{id}/comments` | | `CommentOut[]` |
| POST | `/shopkeeper/reels/{id}/comments/{cid}/replies` | `{body}` | 201 `CommentOut` (is_shop = true) |
| DELETE | `/shopkeeper/reels/{id}/comments/{cid}` | | 204 (with replies) |
| GET | `/shopkeeper/reel-options` | | `{offers: live offers, products: visible items}` for the form |

## Customer

| Method | Path | Notes |
|---|---|---|
| GET | `/customer/reels?latitude&longitude&category&shop_id&offset&limit` | `{items: ReelOut[], next_offset: int|null, located: bool}` |
| GET | `/customer/reels/{id}` | one reel (for shared links) |
| POST / DELETE | `/customer/reels/{id}/like` | `{liked, likes}` |
| POST / DELETE | `/customer/reels/{id}/save` | `{saved}` |
| POST | `/customer/reels/{id}/view` | `{views}` counted once per customer |
| POST | `/customer/reels/{id}/share` | `{shares}` |
| GET | `/customer/reels/{id}/comments` | `CommentOut[]` newest first, replies nested |
| POST | `/customer/reels/{id}/comments` | `{body}` 1–300 → 201 |
| DELETE | `/customer/reels/{id}/comments/{cid}` | own only |
| POST | `/customer/reels/{id}/report` | `{reason, note?}` → 201; 409 if already reported |

`CommentOut`: `{id, body, created_at, author_name, is_shop, is_mine, replies: CommentOut[]}`

## Admin

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/reports?status=open|closed|all` | `ReportedReel[]`: `{reel: ReelOut, open_count, total_count, reports: [{id, reason, note, status, reporter_name, reporter_email, created_at}]}`, open first, most reports first |
| POST | `/admin/reels/{id}/hide` | status → hidden, open reports → resolved |
| POST | `/admin/reels/{id}/restore` | hidden → live |
| POST | `/admin/reels/{id}/dismiss` | open reports → dismissed |
