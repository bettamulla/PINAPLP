You are developing SIGNAL in PINAPLP, on branch stage1-intelligence only, in C:\Users\Raekw\PINAPLP. npm run verify is green; keep it green. Windows: use PowerShell-safe commands. No stash, reset, clean, force-push, merge, or branch deletion. 30-second timeout on git commands. Do not touch other worktrees.

FIRST: write this brief verbatim to docs/STAGE1.md and create docs/PROGRESS.md with the slices below as a checklist. Update it and commit after every slice. After any context compression, re-read both files before acting. Never ask what to build: the next unchecked slice is your task.

Reuse existing code (news-ingestion.ts, briefing actions, schema, ts-fsrs flashcards). Read before changing. No suppressions, no any-casts. Each slice ends with npm run verify passing and a commit.

SLICE 1, SOURCING: src/config/sources.ts, one editable file, three tiers (mainstream; deep_cut: arXiv, bioRxiv, university and journal press feeds, Hacker News, specialist and natural-history feeds; manual). Robust RSS and Atom parser with entity decoding. Dedupe by URL and title similarity. Persist tier via an idempotent migration. Fixture tests.

SLICE 2, LLM PROVIDER: src/lib/llm/. One interface; Groq and Gemini free-tier implementations chosen by LLM_PROVIDER; validated JSON with one retry; 429 backoff; daily budget table that halts gracefully; cache by content hash; deterministic mock for tests.

SLICE 3, PREFILTER AND ANALYSIS: model-free prefilter (generous for deep_cut, sparing for mainstream). Analysis writes genre (exactly one of Geopolitics, Markets, E-commerce, Tech and AI, Science, Nature and Biology, Space, History and Culture, Health, Oddities, Law and Policy), obscurity 1-10, insight 1-10, scoreReason, impactLine, impactType (Money, Opportunity, Risk, Knowledge, Curiosity). Prompts in separate files under src/prompts/. Profile in src/config/profile.ts: UK founder; Hannsfree; Wattleads; AI agency; music as Kvvon; self-education. Never force a connection; use Curiosity when none is honest. Pure pickDeepCut() with tests.

SLICE 4, SCHEDULING: the repo already has an Inngest route. Reuse it if sound, otherwise Vercel Cron; state the choice and why. Ingest then analyze, Bearer CRON_SECRET auth, idempotent, time-bounded, manually triggerable.

SLICE 5, BRIEFING PAGE: replace mock data with live queries. Deep Cut hero with its reason, ranked deep-cut stories, collapsed one-line mainstream layer, URL-synced genre filters, impact badges, bookmark toggle. Minimal, dark, fast, mobile-first.

Do not merge stage1-eval or build Stages 2 to 5. Finish with a per-slice report: built, skipped, env vars needed, how to trigger the pipeline manually, and the 3 weakest points in the scoring prompts.