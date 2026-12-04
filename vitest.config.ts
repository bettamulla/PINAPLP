import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const sourceDirectory = fileURLToPath(new URL('./src', import.meta.url))

export default defineConfig({
  resolve: {
    alias: { '@': sourceDirectory },
  },
  test: {
    environment: 'node',
    include: [
      'src/db/db.test.ts',
      'src/lib/cron-auth.test.ts',
      'src/lib/news-feed-parser.vitest.test.ts',
      'src/lib/llm/llm.test.ts',
      'src/lib/pipeline/prefilter.test.ts',
    ],
  },
})
