# Implementation Plan: AI chat assistant for customers

**Spec**: [spec.md](spec.md)

## Research
- Both services speak the OpenAI chat format with tool calls, so one small client on `urllib` serves both. No new dependency.
- Tried with the real keys (2026-12-21): `openai/gpt-oss-120b` and `gpt-oss-20b` on Groq answer in about 0.5 s and call tools correctly; `gemini-3.5-flash-lite` takes about 1.5 s. Bigger Gemini models answered 503 or 429, `gemini-2.5-flash` 404. `qwen/qwen3.8-27b` on Groq also calls tools and is the third choice.
- Groq's free plan gives this key 100 requests a day and 8,000 tokens a minute **per model**. One question takes 2-3 requests. Hence several models in a row, short tool results and a daily limit.
- Gemini needs its `extra_content` back with each tool call and Groq doesn't know it. When a model fails, the question starts again with the next one, so the formats never mix. Tools are reads or repeatable saves, so running them twice is safe.

## Design
- `chats`, `chat_messages` (migration). An assistant message stores its text and card references (`[{kind, id}]`), not card contents.
- `app/chat/llm.py`: models in order, one call, pauses after 429 and 5xx.
- `app/chat/tools.py`: tool descriptions and a `ToolBox` that calls the same functions as the pages.
- `app/chat/cards.py`: card references to fresh cards.
- `app/chat/agent.py`: prompt, tool loop (at most 5 rounds), `[[item:12]]` marks in the answer become cards.
- `app/api/routes/chat.py`: `GET /customer/chats`, `GET|DELETE /customer/chats/{id}`, `POST /customer/chats/messages`.
- Web: `components/chat/*` in the customer shell. App: `/chat` screen and a round button.
- No database transaction is held open while waiting for the AI.

## Update 2026-12-22: Ollama and admin settings
- Ollama also speaks the OpenAI chat format at `OLLAMA_URL/v1/chat/completions`, tools included, so the
  same client calls it (no key, and a longer wait since it runs on our own machine). Not tried yet, as asked.
- Table `ai_settings`, one row: `providers` = `[{provider, enabled, models}]` in order, who saved it and when.
  No row → the order from `.env` (Groq, Gemini, Ollama).
- `llm.models(db)` reads that row for every question, so a change works at once. Pauses are kept per service and model.
- `GET|PUT /api/admin/ai-settings`; website page `/admin/ai` with on/off, up/down and model names.

## Constitution check
Role on every endpoint (II); live offers only, cards looked up on every read (III); access tests, and
the AI is faked in tests (IV); 375 px first (V). Principle VI ruled out chat and AI "until the MVP
works": amended to v1.2.0 for this feature, as the owner asked.

## Next phase (planned, not built): fast answers
- Measured: the 10 tool descriptions are about 1,100 tokens and the rules about 400, sent with every request;
  a question takes 2-3 requests, so 5,000-8,000 tokens. The laptop: i7-10610U, 16 GB, no graphics card.
- `app/chat/quick.py`: `parse(text)` reads price, distance, offers, cheap/near in English, Hinglish, Hindi and
  Gujarati (digits of all three) and gives a tool call, or None when unsure (no price, distance, offer or
  cheap/near word, more than 3 words left, or nothing left). `reply()` writes the sentence from the tool result.
- `llm.extract()`: Ollama's own `/api/chat` with a JSON schema (`format`), `keep_alive: 30m`, `num_ctx: 1024`,
  `num_predict: 80`, temperature 0. About 200 tokens in, 40 out.
- `agent.answer`: cache, then quick, then extract (Ollama on and no history), then the tool loop with fewer tools.
- `ToolBox.personal` marks answers that used the saved list, so they are not cached.
