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
