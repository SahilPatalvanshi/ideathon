# Feature Specification: Shop ratings, for customers and merchants

**Feature Branch**: `017-city-map-saved` (shared with 011 to 014) | **Created**: 2026-12-22 | **Status**: Done

**Input**: "Customers can rate shops with stars and a message; add dummy ratings." Then: "Add the rating
on the merchant side too, that is an issue now."

**Roles**: customer and merchant, on the website and in the mobile app.

## The issue
Customers could rate a shop, and other customers saw it. The merchant could not: the reviews address is
for customers only, and no merchant page showed a rating. A merchant did not know what customers said.

## Decisions
- One review per customer and shop. Rating again changes the earlier review.
- The merchant sees the same reviews as customers: name, stars, message and time. Never an email or phone.
- The merchant can only read. They can't rate, edit, hide or delete a review, so ratings stay honest.
- Replying to a review and reporting one are not part of this feature.

## User Scenarios & Testing

### US1 - Rate a shop (customer, P1)
**Acceptance**: 1) 1 to 5 whole stars are needed; the message is optional, at most 500 characters. 2) The
customer can edit or delete their own review. 3) The average (one decimal) and the number of ratings show
on the shop page and in Nearby. 4) A shop nobody rated says "No ratings yet".

### US2 - See my shop's ratings (merchant, P1)
**Acceptance**: 1) My shop has a "Ratings and reviews" section: average, number of ratings, how many people
gave each star, and the reviews, newest first. 2) The dashboard shows the average and number on the shop
card, and it opens that section. 3) The numbers are the same as customers see. 4) With no ratings, the page
says so. 5) There is no form and no edit or delete button. 6) A merchant only gets their own shop's reviews.

## Requirements
- **FR-001**: `GET /customer/shops/{id}/reviews`, `PUT` and `DELETE /customer/shops/{id}/reviews/mine`; customers only.
- **FR-002**: `GET /merchant/shop/reviews`; merchants only, always the signed-in merchant's shop (no shop id
  in the address). 404 when they have no shop yet.
- **FR-003**: `GET /merchant/dashboard` also returns `rating` (null when nobody rated) and `rating_count`.
- **FR-004**: The 50 newest reviews are returned; the merchant page says so when there are more.
- **FR-005**: Works at 360 px, in light and dark, and stars have a text for screen readers.

## Success Criteria
- SC-001: A new customer review shows on the merchant's page the next time it loads.
- SC-002: All backend tests pass, with new tests for the merchant's access.
