# SIGNAL Stage 1 Progress

- [x] Slice 1 — Sourcing: editable three-tier source registry, robust RSS/Atom parsing and entity decoding, URL/title dedupe, idempotent tier migration, fixture tests.
- [x] Slice 2 — LLM provider: Groq/Gemini routing, validated JSON with retry and 429 backoff, daily budget cap, content-hash cache, deterministic test mock.
- [ ] Slice 3 — Prefilter and analysis: model-free prefilter, structured scoring fields and prompts, user profile, pure `pickDeepCut()` with tests.
- [ ] Slice 4 — Scheduling: choose Inngest or Vercel Cron, secure/idempotent/time-bounded ingest-then-analyze pipeline, manual trigger.
- [ ] Slice 5 — Briefing page: live queries, Deep Cut and mainstream layers, URL-synced genre filters, impact badges, bookmark toggle, responsive dark UI.
