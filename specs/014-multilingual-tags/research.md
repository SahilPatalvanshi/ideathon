# Research: Multilingual search tags and fuzzy product search

## 1. Which model and how to call it

- **Decision**: `shop-tags-v2` (fine-tuned Gemma 3 4B, `finetune/out-v3` data) through Ollama's
  `/api/chat` with the training system prompt, `format: "json"`, `temperature: 0`,
  `num_predict: 400`. Model name and URL come from `.env` (`OLLAMA_URL`, `TAG_MODEL`).
- **Rationale**: Measured on 2026-12-20 on this computer: `shop-tags-v2` gave cleaner tags than
  `shop-tags` ("Haircut": *bal katwana, val kapva, haircoot* vs. off-topic *makeup*) in 20-24 s
  warm. The prompt must match training exactly (same system message, `Product:` / `Category:` lines).
- **Alternatives**: `shop-tags` v1 (worse on services); base `gemma3:4b` (weaker scripts per earlier `model-test` results).

## 2. Cleaning model output

- **Decision**: Keep only the five keys; per key keep strings that match the script
  (Latin printable for en/hinglish/gujlish, U+0900-097F for hi, U+0A80-0AFF for gu, spaces allowed),
  trim, collapse spaces, lower-case Latin, drop duplicates, max 40 chars, max 15 per key.
  Same rules validate hand-typed tags (422 on wrong script).
- **Rationale**: Same filter used in `finetune/model-test/run-test.ps1` (mixed-script mistakes were the most common model error).

## 3. Timeouts and failures

- **Decision**: 90 s timeout on the Ollama request; any connection error, timeout or bad JSON → HTTP 503
  with a plain message. The frontend lets the shopkeeper type tags by hand and save.
- **Rationale**: The Next.js proxy gives up at 120 s (`proxyTimeout`), so the backend must answer first.

## 4. Fuzzy search engine

- **Decision**: PostgreSQL `pg_trgm`. One `search_text` column = name + description + all tags,
  lower-case, maintained by a SQLAlchemy `before_insert` / `before_update` hook. Match when
  `search_text` contains the query, or `word_similarity(query, search_text) >= 0.5`.
  Score = `greatest(word_similarity(q, search_text), similarity(q, lower(name)))`, +1 when the name
  contains the query. Order by score (rounded to 0.1), then distance, then name. GIN `gin_trgm_ops` index.
- **Rationale**: Tested on 2026-12-20 against a real tag string: *kurtii* 0.71, *cotten kurti* 0.63,
  *कुरती* (wrong matra) 0.60, exact Devanagari/Gujarati 1.0, unrelated *shoe* 0.2, *jeans* 0.
  Trigrams work for Devanagari and Gujarati in this database (`English_India.1252` collation, UTF-8).
  No extra server, no model at query time.
- **Alternatives**: Calling the model on each query (slow, fails when Ollama is off); Postgres full-text
  search (no typo tolerance, no Indic stemming); an external search engine (against "simple and local first").

## 5. Demo data

- **Decision**: `scripts/generate_demo_tags.py` calls the model once for every unique demo item
  (name + category) and writes `scripts/demo_tags.json` (committed). The seed reads it; items without
  an entry get no tags (still found by name).
- **Rationale**: The seed stays fast and works on a computer without Ollama.
