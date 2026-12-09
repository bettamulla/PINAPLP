You are developing SIGNAL in PINAPLP, on branch stage1-intelligence only, in C:\Users\Raekw\PINAPLP. npm run verify is green; keep it green. Windows: use PowerShell-safe commands. No stash, reset, clean, force-push, merge, or branch deletion. 30-second timeout on git commands. Do not touch other worktrees.

FIRST: write this brief verbatim to docs/STAGE1.md and create docs/PROGRESS.md with the slices below as a checklist. Update it and commit after every slice. After any context compression, re-read both files before acting. Never ask what to build: the next unchecked slice is your task.

Reuse existing code (news-ingestion.ts, briefing actions, schema, ts-fsrs flashcards). Read before changing. No suppressions, no any-casts. Each slice ends with npm run verify passing and a commit.

SLICE 1, SOURCING: src/config/sources.ts, one editable file, three tiers (mainstream; deep_cut: arXiv, bioRxiv, university and journal press feeds, Hacker News, specialist and natural-history feeds; manual). Robust RSS and Atom parser with entity decoding. Dedupe by URL and title similarity. Persist tier via an idempotent migration. Fixture tests.

SLICE 2, LLM PROVIDER: src/lib/llm/. One interface; Groq and Gemini free-tier implementations chosen by LLM_PROVIDER; validated JSON with one retry; 429 backoff; daily budget table that halts gracefully; cache by content hash; deterministic mock for tests.

SLICE 3, PREFILTER AND ANALYSIS: model-free prefilter (generous for deep_cut, sparing for mainstream). Analysis writes genre (exactly one of Geopolitics, Markets, E-commerce, Tech and AI, Science, Nature and Biology, Space, History and Culture, Health, Oddities, Law and Policy), obscurity 1-10, insight 1-10, scoreReason, impactLine, impactType (Money, Opportunity, Risk, Knowledge, Curiosity). Prompts in separate files under src/prompts/. Profile in src/config/profile.ts: UK founder; Hannsfree; Wattleads; AI agency; music as Kvvon; self-education. Never force a connection; use Curiosity when none is honest. Pure pickDeepCut() with tests.

SLICE 4, SCHEDULING: the repo already has an Inngest route. Reuse it if sound, otherwise Vercel Cron; state the choice and why. Ingest then analyze, Bearer CRON_SECRET auth, idempotent, time-bounded, manually triggerable.

SLICE 5, BRIEFING PAGE: replace mock data with live queries. Deep Cut hero with its reason, ranked deep-cut stories, collapsed one-line mainstream layer, URL-synced genre filters, impact badges, bookmark toggle. Minimal, dark, fast, mobile-first.

Do not merge stage1-eval or build Stages 2 to 5. Finish with a per-slice report: built, skipped, env vars needed, how to trigger the pipeline manually, and the 3 weakest points in the scoring prompts.

SLICE 11, NVIDIA AS THE AI
Make NVIDIA NIM the default and primary LLM for everything.
1. Add src/lib/llm/nvidia.ts implementing the existing provider interface. Use plain fetch, no new dependency. Base URL https://integrate.api.nvidia.com/v1 (env NVIDIA_BASE_URL, with that default), POST /chat/completions, Authorization: Bearer NVIDIA_API_KEY. Env: LLM_PROVIDER=nvidia, NVIDIA_API_KEY, NVIDIA_MODEL (analysis) and optional NVIDIA_MODEL_ASSISTANT (chat), NVIDIA_RPM (default 30). The key is server-side only: never NEXT_PUBLIC, never logged, never in client bundles.
2. Do not hardcode a model. Write scripts/nvidia-smoke.ts: GET /v1/models, print the ids, run one tiny completion on the chosen model, report latency and tokens. Never print the key. Use it to choose sensible defaults (a fast instruct model for analysis, a stronger one for the assistant), document the choice and why in docs/NVIDIA.md, and make both overridable by env.
3. Free-tier discipline: a token-bucket pacer at NVIDIA_RPM; honour Retry-After on 429 with exponential backoff and jitter; the existing daily budget and content-hash cache stay in force; batch several articles per call; time-bound every request with AbortController.
4. Structured output: request JSON via response_format where the model supports it, but ALWAYS validate with the existing schemas and retry once with a stricter instruction on failure. Strip any reasoning wrappers (for example <think>...</think>) and code fences before parsing. Temperature low for scoring.
5. Route EVERY model call through this one module, including the assistant and legacy src/lib/ai.ts. Grep for any direct OpenAI, Anthropic, Groq or Gemini usage and remove it. Keep the provider interface swappable, but delete code and dependencies that become dead.
6. Tests with a mocked fetch: success, 429 then success, malformed JSON then retry, think-tag stripping, timeout, missing key giving a clear error, and pacing under load. Update .env.example and the README env table.
Report honestly that live calls are unverified unless you actually ran the smoke script with a real key.

SLICE 12, UI AUDIT
Before changing anything, audit every route (/, /briefings, /saved, /assistant, /knowledge, /perspectives, /predictions, /settings, /storylines). Write docs/UI-AUDIT.md: per page, what is broken or slapdash, whether it uses live or mock data, duplicated components, inconsistent spacing, type and colour, tap targets under 44px, horizontal overflow, and contrast failures. If Playwright is available, capture screenshots at 360, 390, 768, 1024 and 1440 px widths into docs/ui/before/. If not, say so plainly.

SLICE 13, UI REBUILD (mobile-first, then desktop)
1. Foundation: viewport meta with viewport-fit=cover; design tokens (spacing scale, a type scale of at most 6 sizes, one accent colour, surface and border colours) as CSS variables; dark theme with text contrast of at least 4.5:1; use 100dvh, never 100vh; respect safe-area insets; honour prefers-reduced-motion.
2. Navigation: below 1024px a fixed bottom tab bar (Briefings, Saved, Assistant, More); at 1024px and above a left sidebar. Preview pages that still run on mock data live under More, clearly labelled Preview. Never present mock data as live.
3. Components: ONE card component, one button, one badge, one skeleton, one empty state and one error state, shared everywhere. Delete duplicates once nothing imports them.
4. Briefings page: Deep Cut hero card first, ranked deep-cut stories, then the collapsed mainstream row. Genre filters as a horizontally scrollable chip row on mobile (scroll-snap, no wrapping chaos) and a sidebar or wrapped row on desktop, still URL-synced. Impact type as a small readable badge, impact line limited to two lines with expand. Bookmark button at least 44px with optimistic feedback.
5. Assistant page: full-height chat with a sticky input above the keyboard, input font-size at least 16px (prevents iOS zoom), streaming or progress state, readable message width on desktop, and a clear error when the budget or rate limit is hit.
6. Accessibility: semantic landmarks, one h1 per page, visible focus-visible rings, aria-labels on icon-only buttons, aria-current on active nav, keyboard operable everywhere, labels on every form control.
7. No horizontal scroll at 320 px. Long titles and URLs wrap or truncate cleanly. Tables and code scroll inside their own container.

SLICE 14, UI VERIFY
Re-capture screenshots at 360, 390, 768, 1024 and 1440 px into docs/ui/after/ if Playwright is available. Run an accessibility pass (axe or Lighthouse if installable; otherwise a manual checklist). Run npm run verify. Update the README with the env table and the manual trigger commands.

FINISH
Per-slice report: built, skipped, unverified, remaining risks; the model ids you chose and why; env vars I must set in Vercel (NVIDIA_API_KEY, LLM_PROVIDER=nvidia, NVIDIA_MODEL, plus those already required); and the 3 UI issues you could not fix.