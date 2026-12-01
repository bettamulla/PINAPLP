import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/db/db.test.ts', 'src/lib/news-feed-parser.vitest.test.ts'],
  },
})
