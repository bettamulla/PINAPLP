# NVIDIA NIM (Slice 11)

## Status

- Live NVIDIA calls: **UNVERIFIED** in this environment (no `NVIDIA_API_KEY` available; smoke script was not run).
- Provider implementation/tests: verified locally with mocked `fetch` (see slice 11 report / vitest).

## Defaults (provisional, overridable by env)

| Purpose | Env | Default | Why |
|---|---|---|---|
| Analysis (genre/score/impact) | `NVIDIA_MODEL` | `meta/llama-3.1-8b-instruct` | Fast/cheap instruction model suited to short structured JSON outputs; keeps free-tier RPM/budget headroom for batched article analysis. |
| Assistant/chat | `NVIDIA_MODEL_ASSISTANT` | `meta/llama-3.1-8b-instruct` | Same default for simplicity/cost; override to a stronger model (e.g. `meta/llama-3.1-70b-instruct`) when response quality matters more than quota. |

Both defaults are **provisional**. Run the smoke script with a real key and pick the best available IDs from the printed model list:

```powershell
$env:NVIDIA_API_KEY="nvapi-..."
npm run nvidia:smoke
```

Optional overrides:

```powershell
$env:NVIDIA_BASE_URL="https://integrate.api.nvidia.com/v1"
$env:NVIDIA_MODEL="meta/llama-3.1-8b-instruct"
$env:NVIDIA_MODEL_ASSISTANT="meta/llama-3.1-70b-instruct"
$env:NVIDIA_RPM="30"
$env:NVIDIA_BATCH_SIZE="4"
```

## Free-tier discipline

- Token-bucket pacer at `NVIDIA_RPM` (default 30).
- `Retry-After` honored on 429; exponential backoff + jitter.
- Daily call budget (`LLM_DAILY_CALL_BUDGET`) and content-hash cache remain enforced.
- Analysis batches several articles per call (`NVIDIA_BATCH_SIZE`).
- Every request is time-bound with `AbortController`/fetch timeout.

## Security

- `NVIDIA_API_KEY` is server-side only. Never `NEXT_PUBLIC_*`, never logged, never returned to clients.
- Smoke script prints model ids/latency/tokens only; it never prints the key.

## Routing

- All model calls route through `src/lib/llm/` (`NvidiaProvider` by default).
- `src/lib/ai.ts` (assistant/analysis helpers) uses the shared provider module.
- Groq/Gemini providers remain swappable via `LLM_PROVIDER=groq|gemini` (unit-tested with mocked fetch; live calls unverified here).
