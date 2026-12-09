# SIGNAL

Personal intelligence platform (Next.js 14). Stage 1: ingest sources, analyze with NVIDIA NIM, and surface a daily briefing.

## Setup

```powershell
npm install
Copy-Item .env.example .env.local
# fill env values
npm run db:push
npm run dev
```

## Environment variables

| Name | Required | Default | Purpose |
|---|---:|---|---|
| `DATABASE_URL` | yes | - | Postgres connection string |
| `LLM_PROVIDER` | yes | `nvidia` | `nvidia` (primary), `groq`, or `gemini` |
| `NVIDIA_API_KEY` | when provider=nvidia | - | NVIDIA NIM API key (server-side only) |
| `NVIDIA_BASE_URL` | no | `https://integrate.api.nvidia.com/v1` | NVIDIA NIM base URL |
| `NVIDIA_MODEL` | no | `meta/llama-3.1-8b-instruct` | Analysis model (provisional until smoke) |
| `NVIDIA_MODEL_ASSISTANT` | no | `NVIDIA_MODEL` | Assistant/chat model |
| `NVIDIA_RPM` | no | `30` | Requests-per-minute pacer limit |
| `NVIDIA_BATCH_SIZE` | no | `4` | Articles per batched analysis call |
| `LLM_DAILY_CALL_BUDGET` | no | `100` | Max LLM calls/day (atomic budget) |
| `GROQ_API_KEY` | when provider=groq | - | Groq fallback key |
| `GEMINI_API_KEY` | when provider=gemini | - | Gemini fallback key |
| `GROQ_MODEL` | no | `llama-3.1-8b-instant` | Groq model |
| `GEMINI_MODEL` | no | `gemini-1.5-flash-latest` | Gemini model |
| `CRON_SECRET` | yes for cron | - | Bearer token for cron routes |
| `ALLNEWS_API_KEY` | no | - | Optional AllNews ingestion source |
| `NEXT_PUBLIC_APP_URL` | no | `http://localhost:3000` | App URL |
| `NEXT_PUBLIC_CLERK_*` / `CLERK_SECRET_KEY` | optional | - | Clerk auth (middleware allows all routes by default) |

## Manual pipeline trigger

```powershell
# ingest (fetch sources -> persist unanalyzed articles)
curl.exe -X POST http://localhost:3000/api/cron/ingest -H "Authorization: Bearer $env:CRON_SECRET"

# analyze (run LLM analysis on unanalyzed articles)
curl.exe -X POST http://localhost:3000/api/cron/analyze -H "Authorization: Bearer $env:CRON_SECRET"
```

## NVIDIA smoke check

```powershell
$env:NVIDIA_API_KEY="nvapi-..."
npm run nvidia:smoke
```

## Verification

```powershell
npm run verify
```
