# SIGNAL Stage 1 Progress

- [x] Slice 1 — Sourcing: editable three-tier source registry, robust RSS/Atom parsing and entity decoding, URL/title dedupe, idempotent tier migration, fixture tests.
- [x] Slice 2 — LLM provider: Groq/Gemini routing, validated JSON with retry and 429 backoff, daily budget cap, content-hash cache, deterministic test mock.
- [x] Slice 3 — Prefilter and analysis: model-free prefilter, structured scoring fields and prompts, user profile, pure `pickDeepCut()` with tests.
- [x] Slice 4 — Scheduling: choose Inngest or Vercel Cron, secure/idempotent/time-bounded ingest-then-analyze pipeline, manual trigger.
- [x] Slice 5 — Briefing page: live queries, Deep Cut and mainstream layers, URL-synced genre filters, impact badges, bookmark toggle, responsive dark UI.
- [ ] Slice 11 — NVIDIA as the AI: NVIDIA NIM default provider, routing, batching, tests, env/docs.
- [ ] Slice 12 — UI audit: per-route audit doc and before-screenshot status.
- [ ] Slice 13 — UI rebuild: mobile-first foundation, nav, shared components, briefings/assistant, a11y.
- [ ] Slice 14 — UI verify: after audit/verify, README env table and manual triggers.

## Slice 3 — completed

- Kept the model-free tier-aware prefilter and added its tests to Vitest alongside pure `pickDeepCut()` tests.
- Made analysis results discriminated by `skipped`, removed genre and impact type assertions, and aligned the cron analysis route with the shared analyzer.
- Defined the UK founder profile and made the impact prompt ground recommendations only in honest profile connections, using Curiosity when none exists.
- `npm run verify`: passed (exit 0); typecheck, lint, 21 tests, and clean production build all passed.

## Slice 4 — completed

- Chose Vercel Cron because the existing Inngest route was a placeholder without registered jobs; the Inngest endpoint now reports that it is retired.
- Kept the existing ordered schedules: ingest at 06:00 UTC, then analyze at 07:00 UTC. Both routes accept only `Authorization: Bearer CRON_SECRET`; manual runs use the same routes in that order.
- Added 60-second route limits, 10-second feed/model request timeouts, bounded model backoff, and deadline-aware analysis that reports deferred stories. Ingestion remains URL-upserted and analysis uses cached content hashes.
- Added bearer-auth tests; `npm run verify`: passed (exit 0), with 24 tests and a successful production build.

## Slice 5 — completed

- Replaced briefing fixture rendering with a server-side Drizzle query for analyzed articles, split into the highest-scoring Deep Cut, ranked deep cuts, and mainstream stories.
- Added live saved-article lookup for locally bookmarked URLs; briefing and saved APIs read from the organic DB.
- Kept genre filters synchronized to repeatable URL parameters, displayed the Deep Cut reason and impact badges, and collapsed mainstream headlines into one expandable line.
- `npm run verify`: passed (exit 0); typecheck, lint, 24 tests, and the production build all passed.
