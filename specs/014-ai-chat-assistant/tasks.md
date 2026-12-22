# Tasks: AI chat assistant for customers

- [x] T001 Constitution v1.2.0, roadmap, settings and `.env.example`
- [x] T002 Tables `chats` and `chat_messages` with migration
- [x] T003 AI client with fallback order and pauses
- [x] T004 Tools on top of the existing customer functions
- [x] T005 Cards, prompt and tool loop
- [x] T006 Endpoints with limits
- [x] T007 Backend tests: access, own chats only, tools, fallback, cards, limits
- [x] T008 Website: button, panel, cards, history
- [x] T009 App: button, chat screen, cards, history
- [x] T010 Real questions with both services; browser check light, dark and 375 px
- [x] T011 pytest, tsc, lint, build; docs
- [x] T012 Ollama as a third service (`OLLAMA_CHAT_MODELS`, default `qwen2.5:3b`)
- [x] T013 Table `ai_settings`, `GET|PUT /api/admin/ai-settings`, models read from it
- [x] T014 Backend tests: admin only, checks, order and on/off used by the chat
- [x] T015 Website: admin "AI assistant" page
- [ ] T016 Try Ollama with a real model
- [x] T020 Search close by first and wider when needed; full matches before similar ones
- [x] T021 "See all" button on the website and in the app, with the same filters on the search page
- [x] T022 Shop rating on cards and search results, sort by rating

Next phase (not started):
- [ ] T017 Plain searches without AI (`quick.py`), answer sentences in 4 languages
- [ ] T018 One-call filter step on Ollama, cache, fewer tools
- [ ] T019 Tests; measure the time with the real Ollama
