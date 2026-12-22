# Feature Specification: Find Forest Salon by related words

**Feature Branch**: `017-city-map-saved` (shared) | **Created**: 2026-12-22 | **Status**: Done

**Input**: "I created the merchant Forest Salon with Hair colours. If anyone searches haircut, salon or related
words, they should see it. Now it only shows when I search exactly Hair colours. For this merchant only."

**Roles**: customer (searches), merchant (Forest Salon).

## The issue
"Hair colours" was saved without search tags, the only item in the app without them. Search looks at an
item's name, description and tags (spec 008), so only its name could match.

## User Scenarios & Testing

### US1 - Find the salon by a related word (customer, P1)
**Acceptance**: 1) "salon", "beauty parlour", "haircut", "hair cut", "hair colour" and "forest salon" show Forest
Salon's Hair colours. 2) So do the same words in Hindi, Gujarati, Hinglish and Gujlish. 3) Opening the result
shows the item's page with its shop.

### Edge Cases
- Unrelated words (pizza, shoes, gym) and services it does not list (manicure, massage) don't show it.
- A "haircut" search lists real haircuts first and Hair colours after them.
- Items added to this shop later need their own tags, from **Generate tags** or typed in the item's form.

## Requirements
- **FR-001**: Hair colours of Forest Salon has tags for salon, haircut and hair colour in all five languages.
- **FR-002**: The tags follow the limits of spec 008 and the merchant can edit or remove them.
- **FR-003**: No other shop's item and no search rule changes.

## Success Criteria
- **SC-001**: All 34 related words tried find the item; none of the 11 unrelated words do.
- **SC-002**: For those 45 words, the other items found are the same as before.

## Assumptions
- The salon also does haircuts, as its own description says, so showing it for "haircut" is not misleading.
- "Offer" in the request means the catalog item. The shop has no entry under Offers, so the Offers tab stays empty.
