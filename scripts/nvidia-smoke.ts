/**
 * NVIDIA NIM smoke check (no secrets printed).
 *
 * Usage:
 *   NVIDIA_API_KEY=... npm run nvidia:smoke
 * Optional:
 *   NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
 *   NVIDIA_MODEL=meta/llama-3.1-8b-instruct
 */

const baseUrl = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '')
const apiKey = process.env.NVIDIA_API_KEY
const model = process.env.NVIDIA_MODEL || 'meta/llama-3.1-8b-instruct'

if (!apiKey) {
  console.error('NVIDIA_API_KEY is not set. Export it before running this smoke script.')
  process.exit(1)
}

async function main(): Promise<void> {
  const modelsRes = await fetch(`${baseUrl}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (!modelsRes.ok) {
    const body = await modelsRes.text().catch(() => '')
    throw new Error(`GET /models failed: ${modelsRes.status} ${body.slice(0, 300)}`)
  }
  const modelsPayload = (await modelsRes.json()) as { data?: Array<{ id?: string }> }
  const ids = (modelsPayload.data ?? []).map((m) => m.id).filter((id): id is string => typeof id === 'string')
  console.log(`Models available (${ids.length}):`)
  for (const id of ids.slice(0, 40)) console.log(` - ${id}`)
  if (ids.length > 40) console.log(` ... (${ids.length - 40} more)`)

  const started = Date.now()
  const completionRes = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: 'Reply with JSON: {"ok":true}' }],
      temperature: 0,
      max_tokens: 32,
    }),
  })
  const latencyMs = Date.now() - started
  const bodyText = await completionRes.text()
  if (!completionRes.ok) {
    throw new Error(`POST /chat/completions failed: ${completionRes.status} ${bodyText.slice(0, 300)}`)
  }
  const payload = JSON.parse(bodyText) as {
    usage?: { total_tokens?: number; prompt_tokens?: number; completion_tokens?: number }
    choices?: Array<{ message?: { content?: string } }>
  }
  console.log(`Model: ${model}`)
  console.log(`Latency: ${latencyMs}ms`)
  console.log(`Tokens: ${JSON.stringify(payload.usage ?? {})}`)
  console.log(`Reply: ${(payload.choices?.[0]?.message?.content ?? '').slice(0, 200)}`)
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(message)
  process.exit(1)
})
