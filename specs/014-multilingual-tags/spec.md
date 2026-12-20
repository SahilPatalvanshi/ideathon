# Feature Specification: Multilingual search tags and fuzzy product search

**Feature Branch**: `014-multilingual-tags`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "When a shopkeeper adds a product or service, give them a Generate tags option. Tags are made by our fine-tuned Ollama model in different languages (English, Hindi, Gujarati, Hinglish, Gujlish) with spelling variants, so search works with spelling mistakes, Gujlish and Hinglish. The shopkeeper can edit the tags before saving. Products and services are then searchable by these tags, for the shopkeeper in their own catalog and for customers."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Generate and edit tags while adding a product (Priority: P1)

A shopkeeper types a product or service name ("Cotton kurti", "Haircut") in the add/edit form and
taps **Generate tags**. After a short wait the form shows tags grouped by language: English, Hindi
(हिंदी), Gujarati (ગુજરાતી), Hinglish and Gujlish, for example *kurti, suti kurti, kurtee, कुर्ती,
કુર્તી, sutrau kurti*. The shopkeeper removes a wrong tag with one tap, types to add their own, and
saves the product. The tags are saved with it and shown again when the product is edited.

**Why this priority**: Without tags there is nothing for the multilingual search to find. It is
the core of the feature and works on its own (tags are visible and editable even before search).

**Independent Test**: Add a product "Cotton kurti", tap Generate tags, delete one tag, add "kurta
cotton", save; reopen the product and see exactly that tag list.

**Acceptance Scenarios**:

1. **Given** the add form with a name filled in, **When** the shopkeeper taps Generate tags, **Then** a progress state is shown and, when done, tags appear grouped under the five languages.
2. **Given** generated tags, **When** the shopkeeper removes a tag or adds a new one and saves, **Then** the saved item has exactly the edited tag list.
3. **Given** the name is empty or shorter than 2 letters, **When** the shopkeeper looks at Generate tags, **Then** the button is disabled with a hint "Type the name first".
4. **Given** tags already exist, **When** the shopkeeper taps Generate tags again (for example after changing the name), **Then** they are asked whether to replace the current tags, and nothing is lost if they say no.
5. **Given** the tag generator is not running or takes too long, **When** the shopkeeper taps Generate tags, **Then** a friendly message says tags could not be made right now, and they can still add tags by hand and save the product.
6. **Given** an existing product without tags, **When** the shopkeeper opens it to edit, **Then** they can generate or type tags in the same way.

---

### User Story 2 - Customer searches nearby products and services in any language (Priority: P1)

A customer opens Search and types what they want the way they speak it: "joota", "chappal",
"kurtee", "बाल कटवाना", "વાળ કાપવા", "haircoot". Results show matching products and services from
nearby shops, closest and best-matching first, each with its name, price, shop name, area and
distance. Tapping a result opens that shop's page.

**Why this priority**: This is the customer value of the tags: finding the right product at a
nearby shop without knowing the exact English name or spelling.

**Independent Test**: With a tagged "Cotton kurti" in a shop, search "kurtee", "कुर्ती" and
"sutrau kurti" as a customer and see the item each time; search "kurtii" (typo) and still see it.

**Acceptance Scenarios**:

1. **Given** an item tagged "kurtee", **When** a customer searches "kurtee", **Then** the item is in the results.
2. **Given** an item named "Cotton kurti", **When** a customer searches with one or two wrong letters ("kurtii", "cotten kurti"), **Then** the item is still found.
3. **Given** a search in Devanagari or Gujarati script, **When** an item has a tag in that script, **Then** the item is found.
4. **Given** the customer's location is known, **When** results show, **Then** each shows its distance and nearer good matches come before farther ones.
5. **Given** an item is hidden by the shopkeeper or its shop is not set up, **When** a customer searches, **Then** that item never appears.
6. **Given** nothing matches, **When** the search finishes, **Then** a clear "No products or services found" message with a tip to try another word is shown.

---

### User Story 3 - Shopkeeper searches their own catalog (Priority: P2)

On the catalog page the shopkeeper types in a search box ("joota", "haircoot") and the list
narrows to their own products or services that match by name, description or tags, with the same
spelling and language tolerance.

**Why this priority**: Useful for shops with many items and lets the shopkeeper check how customers
will find their items, but the shop works without it.

**Independent Test**: In a catalog with 10 items, type a Gujlish tag of one item and see only the
matching item(s); clear the box and see all items again.

**Acceptance Scenarios**:

1. **Given** a catalog with several items, **When** the shopkeeper types a tag word, **Then** only matching items (including hidden ones) are shown.
2. **Given** a search that matches nothing, **When** typed, **Then** a "No items match" message and a clear button show.

### Edge Cases

- The model returns broken output, extra keys, words in the wrong script, duplicates or very long phrases: only clean tags are kept (right script per language, trimmed, lower-case Latin, no duplicates, each at most 40 characters, at most 15 per language).
- The model takes longer than the time limit (90 seconds): the request stops and the shopkeeper is told to try again or add tags by hand.
- Two shopkeepers generate at the same time: both requests are served (one after another if the model can only do one at a time); nobody sees another shop's tags.
- A shopkeeper edits the product name after generating tags: tags stay as they are until the shopkeeper regenerates or edits them.
- Very short searches (1 letter): the customer is asked to type at least 2 letters.
- Search text with extra spaces, capital letters or mixed scripts still matches.
- Items created before this feature have no tags: they are still found by name and description.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The product/service add and edit form MUST offer a **Generate tags** action that uses the item name, the shop's category and, if present, the description.
- **FR-002**: Generated tags MUST be grouped into five languages: English, Hindi (Devanagari script), Gujarati (Gujarati script), Hinglish and Gujlish (Latin letters, with common spelling variants).
- **FR-003**: The shopkeeper MUST be able to remove any tag and add their own tag in any language group before saving; generated tags are only a suggestion until saved.
- **FR-004**: Tags MUST be saved with the item and returned when the item is edited later. An item may have no tags.
- **FR-005**: Each tag MUST be 1-40 characters after trimming; each language group holds at most 15 tags; duplicates within a group are removed; Latin-letter tags are stored lower-case.
- **FR-006**: Hindi tags MUST contain only Devanagari letters and Gujarati tags only Gujarati letters (plus spaces); other generated words are dropped. Hand-typed tags in the wrong script are rejected with a message next to the field.
- **FR-007**: If the generator is not available, fails or takes longer than 90 seconds, the shopkeeper MUST see a clear message and MUST still be able to save the item with or without hand-typed tags.
- **FR-008**: Only a signed-in shopkeeper with a shop may generate tags or change their items' tags; this is checked on the server.
- **FR-009**: Customers MUST have a search that finds visible products and services of set-up shops by name, description and tags, tolerating small spelling mistakes (one or two wrong, missing or extra letters in a word of 5+ letters).
- **FR-010**: Search MUST work for Latin (English, Hinglish, Gujlish), Devanagari and Gujarati input without the customer choosing a language.
- **FR-011**: Customer results MUST show item name, price label, shop name, shop area and, when the customer's location is shared, the distance; results are ordered by how well they match, then by distance. At most 30 results are shown.
- **FR-012**: Customer search MUST never show hidden items or items of shops that are not set up.
- **FR-013**: The shopkeeper's catalog page MUST have a search box that filters their own items (visible and hidden) with the same matching rules.
- **FR-014**: Search MUST keep working when the tag generator is off (search never waits for the generator).
- **FR-015**: Which generator model is used and where it runs MUST be set once by the operator in the app settings file, not by shopkeepers or customers.
- **FR-016**: Demo data MUST include tags for demo items so search can be shown without running the generator.

### Key Entities

- **Catalog item tags**: The search words of one product or service, grouped by language (en, hi, gu, hinglish, gujlish), each a short list of words. Belongs to exactly one catalog item; edited only by that shop's owner.
- **Search result**: A matching catalog item with its shop's name, area and distance from the customer, plus how well it matched.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A shopkeeper can generate, review and save tags for a new item in under 1 minute on the target computer (generation itself typically 20-40 seconds).
- **SC-002**: For the demo items, searching the Hinglish, Gujlish, Hindi or Gujarati word of an item finds it in the top 10 results at least 90% of the time.
- **SC-003**: A search with one wrong letter in a word of 5+ letters still finds the intended item in the top 10 results at least 90% of the time.
- **SC-004**: Search results appear in under 1 second for the demo data (80 shops, ~350 items).
- **SC-005**: 100% of items saved while the generator is down are saved successfully (generator failure never blocks saving).

## Assumptions

- The tag generator is the fine-tuned `shop-tags-v2` model (Gemma 3 4B) already built in `finetune/`, running in Ollama on the same computer as the backend. No cloud AI.
- No settings screen: the operator sets the model name and address in the root `.env` (defaults: local Ollama, `shop-tags-v2`). Shopkeepers only see the Generate tags button.
- Generation happens only when the shopkeeper taps the button, never automatically, so saving an item stays instant.
- Tags are shown to the shopkeeper but not to customers (customers only see better search results).
- The customer search here covers products and services only; searching shops, offers and areas stays in planned spec 007, which can reuse this search.
- Demo tags are generated once with the model by a script and stored in the repository, so the seed does not need Ollama.
