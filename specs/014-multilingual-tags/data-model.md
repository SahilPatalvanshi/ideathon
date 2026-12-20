# Data Model: Multilingual search tags

## catalog_items (changed)

| Column | Type | Notes |
|---|---|---|
| `tags` | JSONB, not null, default `{}` | `{"en": [...], "hi": [...], "gu": [...], "hinglish": [...], "gujlish": [...]}`; missing keys mean empty |
| `search_text` | TEXT, not null, default `''` | lower(name + description + every tag), spaces collapsed. Written by the app on every insert/update, never by the client |

Index: `ix_catalog_items_search_trgm` GIN (`search_text gin_trgm_ops`). Extension: `pg_trgm`.

## TagSet (API shape)

| Key | Script | Example |
|---|---|---|
| `en` | Latin, lower-case | `kurti`, `cotton kurti` |
| `hi` | Devanagari | `कुर्ती`, `सूती कुर्ती` |
| `gu` | Gujarati | `કુર્તી`, `સુતરાઉ કુર્તી` |
| `hinglish` | Latin, lower-case | `suti kurti`, `kurtee` |
| `gujlish` | Latin, lower-case | `sutrau kurti`, `kurtie` |

Rules: each tag 1-40 chars after trim; ≤ 15 per key; no duplicates per key.
