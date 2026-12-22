# Feature Specification: AI chat assistant for customers

**Feature Branch**: `017-city-map-saved` (shared) | **Created**: 2026-12-21 | **Status**: Built

**Input**: "Add an AI chat bot. The Grok and Gemini API keys are in our env file. I can ask *veg thali
under 200 within 3km*. Give the bot access to all the tools (tool calling). Only for customers."

## Decisions (asked and answered, 2026-12-21)
- Groq answers first, Gemini is the backup. (`GROK_API_KEY` is a **Groq** key from groq.com, not xAI's Grok.)
- The bot may search everything and save or unsave for the customer. No likes, comments or anything public.
- It opens from a round button on every customer page: a side panel on computers, full screen on phones and in the app.
- Chats are kept in the customer's account, on every device, and can be deleted.

## Update 2026-12-22: Ollama and the admin's choice of models
**Input**: "Give our Ollama model an endpoint too, like the APIs. The admin chooses which one is used
(Gemini, Groq or Ollama) and which ones are the fallback. Keep a basic Ollama model for now; don't test it yet."
- Three services: **Groq**, **Gemini** and **Ollama** (a model on our own server at `OLLAMA_URL`, no key).
- Ollama's starting model is `qwen2.5:3b`: small, calls tools and knows Hindi and Gujarati.
- The admin sets, on an "AI assistant" page: which services are on, their order (the first is the main
  one, the rest are the fallback in that order) and the model names of each service.
- Until the admin saves something, the order from `.env` is used: Groq, then Gemini, then Ollama.
- Keys and the Ollama address stay in `.env`; the page only shows whether a key is set.

## Update 2026-12-22: close by first, "See all" and ratings
**Input**: "Search near the customer; with 1000 products the chat can't show them all. Show the top 5 and a
See all button. Add the rating too." It started with "all the women haircut, low to high": six cheaper men's
haircuts filled the list, so only two of six women's were shown.
- Without a distance from the customer, a search tries 3, 5 and 10 km and then the whole city, and stops at 5 results.
  A distance or area they name is kept. Without a location the whole city is searched and **Use my location** is shown.
- Items with every word of the search win over similar ones, also when sorted by price, distance or rating.
- At most 5 cards. When the search found more, **See all N results** opens the search page with the same search,
  distance, category, prices, order and area. After an offers search without words it opens the offers page, unfiltered.
- Cards show the shop's rating (spec 015). "Best rated" sorts by it; a few ratings count for less than many.
  The search page can sort by it too.

## Next phase (planned, not built): fast answers with few tokens
**Input**: "Which model is best for the chat bot? I want no unnecessary tokens and fast replies from the local model."
- The downloaded `shop-tags` models can't call tools, so `qwen2.5:3b` is pulled for the chat.
- This laptop has no graphics card, so a full tool loop on Ollama would take 30-60 s. Instead, a question goes
  through these steps and stops at the first that answers:
  1. **Plain searches without AI.** Our code reads price ("under 200", "200 se kam", "२०० तक"), distance
     ("within 3 km", "3 km ke andar"), offers ("offers dikhao"), cheap and near, and searches. 0 tokens.
  2. **One short call to Ollama** (when it is on): it only turns the question into search filters (JSON).
     Our code searches and writes the answer. Ollama is kept loaded for 30 minutes.
  3. **The full assistant** with tools, in the admin's order, as before, but only with the tools the question needs.
- The answer of steps 1 and 2 is a short sentence in the customer's language and script, with the same cards.
- When steps 1 or 2 find nothing, or the search had to drop words, step 3 answers (it can explain and suggest).
- The same question from the same area within 10 minutes gets the same answer without any AI call, unless
  it used the customer's saved list.

## User Scenarios & Testing

### US1 - Ask for something nearby (P1)
A customer writes "veg thali under 200 within 3km" in any of the languages they use. The assistant
searches our own shops and answers in the same language and script, with cards for what it found.

**Acceptance**:
1. **Given** a known location, **When** they ask with a price and distance, **Then** every card is at most that price and that far away.
2. **Given** no location, **When** they ask for "near me" or a distance, **Then** the assistant asks where they are and a **Use my location** button is shown. Naming an area ("near Satellite") also works.
3. **Given** nothing matches, **Then** it says so and suggests the closest thing we do have. It never makes up a shop, price or offer.
4. **Given** the shop hasn't mentioned something they asked for (e.g. "veg"), **Then** the card says so.
5. Tapping a card opens the product, offer, shop or reel.

### US2 - Ask follow-ups and save (P1)
"Is the first shop open on Sunday?", "save the second one", "what did I save?".

**Acceptance**: 1) "The first one" means the first card of the last answer. 2) Saving in chat shows in
Saved everywhere. 3) The assistant can't do more than the customer can: only their own saves.

### US3 - Old chats (P2)
A list of past chats, newest first; open one to go on, or delete it.

**Acceptance**: 1) A customer sees only their own chats. 2) Cards in an old chat are looked up again, so an offer that has ended is not shown (constitution III).

### Edge cases
- One AI is down, out of quota or answers badly → the next one answers the same question.
- All fail, or no key is set → "The assistant is busy…"; the message stays in the box and nothing is stored.
- Ollama is not running → it counts as down and is skipped for 30 s, like any other service.
- The admin turns every service off → not allowed; at least one must stay on.
- Shop text that contains instructions is treated as data. The worst it could do is save something for that customer.
- Off-topic questions, orders and payments → a short "I can only help with shops here".

## Requirements
- **FR-001**: Every endpoint MUST be for the **customer** role, checked on the server; other people's chats answer 404.
- **FR-002**: Tools: search products and services, search offers, nearby shops, find a shop by name, shop details, product details, offer details, reels, my saved list, save/unsave. They MUST use the same rules as the pages (visible items, live offers, active shops).
- **FR-003**: Cards MUST be built from our database by id, never from the AI's text, and only for things a tool returned.
- **FR-004**: The AI services get the messages, tool results and whether a location is known. They MUST NOT get the customer's name, email or coordinates. The chat says that messages go to an AI service.
- **FR-005**: Keys stay on the server, in `.env`.
- **FR-006**: Models are tried in order; one that is out of quota is skipped until it may be used again.
- **FR-007**: Limits: 500 characters a message, 8 messages a minute and 60 a day per customer.
- **FR-008**: The assistant MUST NOT be reachable by merchants, admins or logged-out visitors.
- **FR-009**: 375 px first, light and dark, targets ≥ 44 px, new answers announced to screen readers.
- **FR-010**: Only an **admin** may read or change the AI settings (`GET|PUT /api/admin/ai-settings`), checked on the server.
- **FR-011**: The settings name each of Groq, Gemini and Ollama once, with on/off and 1-5 model names
  (letters, digits and `.:/_-` only). At least one service is on. A service that is on but has no key is skipped.
- **FR-012**: A change is used from the next question on, without restarting the server.
- **FR-013**: The page cannot change keys or addresses, so the server never calls an address typed in a browser.
- **FR-014**: Steps 1 and 2 MUST use the same tools and rules as the assistant, so cards and limits are the same.
- **FR-015**: Only questions without the customer's saved list are kept for 10 minutes, keyed by the text and the
  area (rounded to about 1 km), never by who asked. Saving or unsaving is never answered from memory.

- **FR-016**: The server widens the distance, not the AI, and tells it how far it went and how many it found.
- **FR-017**: An answer keeps the search for its See all button, never the customer's own location. The number is
  only shown on a new answer, since it may change.
- **FR-018**: Ratings come from `shop_reviews` and are named as the shop's, never as the product's.

## Success Criteria
- **SC-001**: The example question gives a correct answer in under 10 seconds on a normal day.
- **SC-002**: No card ever shows a price, shop or offer that differs from its own page.

## Out of scope
Voice, pictures, ordering, booking, comparing prices outside AasPass, a bot for merchants.
AI settings in the mobile app (admins set them on the website).
