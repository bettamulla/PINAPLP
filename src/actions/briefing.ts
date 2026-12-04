import { getDb } from '@/db'
import { briefings, briefingStories, articles, users } from '@/db/schema'
import { and, asc, desc, eq } from 'drizzle-orm'
import { OWNER_USER_ID } from '@/config/owner'

async function getOwnerUser() {
  const user = await getDb().query.users.findFirst({
    where: eq(users.clerkId, OWNER_USER_ID),
  })
  if (!user) throw new Error('User not found')
  return user
}

async function getOwnedBriefing(briefingId: string, userId: string) {
  const briefing = await getDb().query.briefings.findFirst({
    where: and(
      eq(briefings.id, briefingId),
      eq(briefings.userId, userId),
    ),
  })
  if (!briefing) throw new Error('Briefing not found')
  return briefing
}

export async function generateDailyBriefing() {
  const db = getDb()
  const user = await getOwnerUser()
  const now = new Date()
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

  const existingBriefing = await db.query.briefings.findFirst({
    where: and(
      eq(briefings.userId, user.id),
      eq(briefings.date, date),
    ),
  })
  if (existingBriefing) return { briefing: existingBriefing, created: false }

  const selectedArticles = await db.query.articles.findMany({
    where: eq(articles.isProcessed, true),
    orderBy: [desc(articles.importanceScore), desc(articles.publishedAt)],
    limit: 5,
  })
  if (selectedArticles.length === 0) {
    return { briefing: null, created: false, reason: 'No processed articles are available.' }
  }

  const [briefing] = await db.insert(briefings).values({
    userId: user.id,
    date,
    title: `SIGNAL Daily Briefing — ${date.toISOString().slice(0, 10)}`,
    summary: `A daily selection of ${selectedArticles.length} processed articles, ranked by importance score.`,
    isGenerated: true,
    generatedAt: now,
  }).returning()

  await db.insert(briefingStories).values(selectedArticles.map((article, index) => ({
    briefingId: briefing.id,
    articleId: article.id,
    rank: index + 1,
    whatHappened: article.summary || article.excerpt || article.content || article.title,
    whyItMatters: article.scoreReason || article.impactLine || article.summary || '',
    whatHappensNext: article.impactLine || '',
    confidence: article.analyzedAt ? 'Medium' : 'Low',
  })))

  return { briefing, created: true, storyCount: selectedArticles.length }
}

async function getOwnerId(db: ReturnType<typeof getDb>) {
  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, OWNER_USER_ID),
    columns: { id: true },
  })
  if (!user) throw new Error('User not found')
  return user.id
}

export async function createBriefing(data: {
  title: string
  description: string
  articleIds: string[]
}) {
  const db = getDb()
  const user = await getOwnerUser()

  // Create the briefing
  const [briefing] = await db.insert(briefings).values({
    title: data.title,
    summary: data.description,
    date: new Date(),
    userId: user.id,
  }).returning()

  // Insert the associated articles
  for (let index = 0; index < data.articleIds.length; index += 1) {
    const articleId = data.articleIds[index]
    const article = await db.query.articles.findFirst({
      where: eq(articles.id, articleId),
    })
    if (article) {
      await db.insert(briefingStories).values({
        briefingId: briefing.id,
        articleId,
        rank: index + 1,
        whatHappened: article.content || '',
        whyItMatters: article.summary || '',
        whatHappensNext: article.content || '',
      })
    }
  }

  return { briefing }
}

export async function updateBriefingStories(briefingId: string, articleUpdates: {
  articleId: string
  whatHappened: string
  whyItMatters: string
  whatHappensNext: string
}[]) {
  const db = getDb()
  const user = await getOwnerUser()
  await getOwnedBriefing(briefingId, user.id)
  const existingStories = await db.query.briefingStories.findMany({
    where: eq(briefingStories.briefingId, briefingId),
  })
  let nextRank = Math.max(0, ...existingStories.map((story) => story.rank)) + 1

  for (const update of articleUpdates) {
    const story = await db.query.briefingStories.findFirst({
      where: and(
        eq(briefingStories.briefingId, briefingId),
        eq(briefingStories.articleId, update.articleId),
      ),
    })
    if (story) {
      await db.update(briefingStories).set({
        whatHappened: update.whatHappened,
        whyItMatters: update.whyItMatters,
        whatHappensNext: update.whatHappensNext,
      }).where(eq(briefingStories.id, story.id))
    } else {
      const article = await db.query.articles.findFirst({
        where: eq(articles.id, update.articleId),
      })
      if (!article) throw new Error('Article not found')

      await db.insert(briefingStories).values({
        briefingId,
        articleId: update.articleId,
        rank: nextRank,
        whatHappened: update.whatHappened,
        whyItMatters: update.whyItMatters,
        whatHappensNext: update.whatHappensNext,
      })
      nextRank += 1
    }
  }

  return { success: true }
}

export async function deleteBriefingStory(briefingId: string, articleId: string) {
  const db = getDb()
  const user = await getOwnerUser()
  await getOwnedBriefing(briefingId, user.id)

  await db.delete(briefingStories).where(and(
    eq(briefingStories.briefingId, briefingId),
    eq(briefingStories.articleId, articleId),
  ))

  return { success: true }
}

export async function getBriefing(briefingId: string) {
  const db = getDb()
  const user = await getOwnerUser()

  const briefing = await db.query.briefings.findFirst({
    where: and(
      eq(briefings.id, briefingId),
      eq(briefings.userId, user.id),
    ),
    with: {
      stories: {
        with: { article: true },
        orderBy: (story, { asc }) => [asc(story.rank)],
      },
    },
  })
  if (!briefing) throw new Error('Briefing not found')

  return { briefing }
}

export async function getUserBriefings() {
  const db = getDb()
  const user = await getOwnerUser()

  const briefingsList = await db.query.briefings.findMany({
    where: eq(briefings.userId, user.id),
    with: { stories: true },
    orderBy: [desc(briefings.date)],
  })

  return {
    briefings: briefingsList.map((briefing) => ({
      ...briefing,
      storyCount: briefing.stories.length,
    })),
  }
}

export async function getBriefingStories(briefingId: string) {
  const db = getDb()
  const user = await getOwnerUser()
  await getOwnedBriefing(briefingId, user.id)

  const stories = await db.query.briefingStories.findMany({
    where: eq(briefingStories.briefingId, briefingId),
    with: { article: true },
    orderBy: [asc(briefingStories.rank)],
  })

  return { stories }
}
