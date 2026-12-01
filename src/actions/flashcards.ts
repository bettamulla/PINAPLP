import { getDb } from '@/db'
import { flashcards, reviewHistory, users, articles, briefingStories } from '@/db/schema'
import { OWNER_USER_ID } from '@/config/owner'
import { and, count, desc, eq, gte, lte } from 'drizzle-orm'
import { generateFlashcards } from '@/lib/ai'
import {
  createNewCard,
  getCardState,
  getRetrievability,
  reviewCard,
} from '@/lib/spaced-repetition'

const RATING_TO_DIFFICULTY = {
  1: 'again',
  2: 'hard',
  3: 'good',
  4: 'easy',
} as const

export async function generateFlashcardsFromArticle(articleId: string) {
  const db = getDb()
  const userId = OWNER_USER_ID
  if (userId !== OWNER_USER_ID) throw new Error('Unauthorized')

  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, userId),
  })
  if (!user) throw new Error('User not found')

  const article = await db.query.articles.findFirst({
    where: eq(articles.id, articleId),
    with: { source: true },
  })
  if (!article) throw new Error('Article not found')

  const briefingStory = await db.query.briefingStories.findFirst({
    where: eq(briefingStories.articleId, articleId),
  })

  const aiAnalysis = briefingStory?.aiAnalysis as Record<string, unknown> | undefined
  const analysis = briefingStory ? {
    whatHappened: briefingStory.whatHappened || '',
    whyItMatters: briefingStory.whyItMatters || '',
    whatHappensNext: briefingStory.whatHappensNext || '',
    confidence: briefingStory.confidence || 'Medium',
    keyEntities: (aiAnalysis?.keyEntities as string[]) || [],
    topics: (aiAnalysis?.topics as string[]) || [],
    importanceScore: Number(aiAnalysis?.importanceScore || 5),
  } : await import('@/lib/ai').then(m => m.analyzeArticle(article.title, article.content || '', article.source.name))

  const result = await generateFlashcards(article.title, article.content || '', analysis)

  const createdCards = []
  for (const cardData of result.cards) {
    const initialState = createNewCard()
    const [card] = await db.insert(flashcards).values({
      userId: user.id,
      articleId: article.id,
      question: cardData.question,
      answer: cardData.answer,
      category: cardData.category,
      tags: cardData.tags,
      dueDate: initialState.due,
      difficulty: initialState.difficulty.toString(),
      stability: initialState.stability.toString(),
      retrievability: getRetrievability(initialState).toString(),
    }).returning()
    createdCards.push(card)
  }

  return { cards: createdCards, count: createdCards.length }
}

export async function getDueCards(limit = 50) {
  const db = getDb()
  const userId = OWNER_USER_ID
  if (userId !== OWNER_USER_ID) throw new Error('Unauthorized')

  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, userId),
  })
  if (!user) throw new Error('User not found')

  const now = new Date()
  const cards = await db.query.flashcards.findMany({
    where: and(
      eq(flashcards.userId, user.id),
      eq(flashcards.isArchived, false),
      lte(flashcards.dueDate, now)
    ),
    orderBy: (f, { asc }) => [asc(f.dueDate)],
    limit,
    with: { article: true, storyline: true },
  })

  return cards
}

export async function reviewFlashcard(
  flashcardId: string,
  rating: 1 | 2 | 3 | 4,
  reviewDurationMs?: number
) {
  const db = getDb()
  const userId = OWNER_USER_ID
  if (userId !== OWNER_USER_ID) throw new Error('Unauthorized')

  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, userId),
  })
  if (!user) throw new Error('User not found')

  const card = await db.query.flashcards.findFirst({
    where: eq(flashcards.id, flashcardId),
  })
  if (!card) throw new Error('Flashcard not found')
  if (card.userId !== user.id) throw new Error('Forbidden')

  const cardState = getCardState({
    difficulty: Number(card.difficulty ?? 0),
    stability: Number(card.stability),
    dueDate: card.dueDate,
    lastReviewedAt: card.lastReviewedAt,
    reviewCount: card.reviewCount ?? 0,
    lapseCount: card.lapseCount ?? 0,
  })

  const { card: nextCard, log } = reviewCard(cardState, rating, new Date())

  await db.update(flashcards).set({
    dueDate: nextCard.due,
    stability: nextCard.stability.toString(),
    retrievability: getRetrievability(nextCard).toString(),
    lastReviewedAt: nextCard.lastReview,
    difficulty: nextCard.difficulty.toString(),
    reviewCount: nextCard.reps,
    lapseCount: nextCard.lapses,
    updatedAt: log.review,
  }).where(and(
    eq(flashcards.id, flashcardId),
    eq(flashcards.userId, user.id),
  ))

  await db.insert(reviewHistory).values({
    flashcardId,
    userId: user.id,
    difficulty: RATING_TO_DIFFICULTY[rating],
    previousStability: card.stability?.toString() ?? '0',
    newStability: nextCard.stability.toString(),
    previousDifficulty: card.difficulty?.toString() ?? '0',
    newDifficulty: nextCard.difficulty.toString(),
    reviewDurationMs,
    reviewedAt: log.review,
  })

  return { success: true, card: nextCard, log }
}

export async function getReviewStats(userId: string, days = 30) {
  const db = getDb()
  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, OWNER_USER_ID),
  })
  if (!user) throw new Error('User not found')
  if (userId !== OWNER_USER_ID && userId !== user.id) throw new Error('Forbidden')

  const now = new Date()
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)

  const [totalResult] = await db.select({ total: count() })
    .from(flashcards)
    .where(eq(flashcards.userId, user.id))

  const reviews = await db.query.reviewHistory.findMany({
    where: and(
      eq(reviewHistory.userId, user.id),
      gte(reviewHistory.reviewedAt, since)
    ),
    orderBy: [desc(reviewHistory.reviewedAt)],
    with: { flashcard: true },
  })

  const completed = reviews.filter((review) => review.difficulty === 'good' || review.difficulty === 'easy').length
  const failed = reviews.filter((review) => review.difficulty === 'again').length
  const average = (values: Array<string | null>) => {
    const numericValues = values.flatMap((value) => value === null ? [] : [Number(value)])
    return numericValues.length === 0
      ? 0
      : numericValues.reduce((sum, value) => sum + value, 0) / numericValues.length
  }
  const averageRetrievability = reviews.reduce((sum, review) => {
    const card = review.flashcard
    if (!card) return sum
    return sum + getRetrievability(getCardState({
      difficulty: Number(card.difficulty ?? 0),
      stability: Number(card.stability),
      dueDate: card.dueDate,
      lastReviewedAt: card.lastReviewedAt,
      reviewCount: card.reviewCount ?? 0,
      lapseCount: card.lapseCount ?? 0,
    }))
  }, 0)
  const cardsWithReviews = reviews.filter((review) => review.flashcard !== null).length
  const avgRetrievability = cardsWithReviews === 0 ? 0 : averageRetrievability / cardsWithReviews

  return {
    total: totalResult.total,
    completed,
    failed,
    avgDifficulty: Math.round(average(reviews.map((review) => review.newDifficulty)) * 100) / 100,
    avgStability: Math.round(average(reviews.map((review) => review.newStability)) * 100) / 100,
    avgRetrievability: Math.round(avgRetrievability * 100) / 100,
    reviews: reviews.length,
  }
}

export async function getRecentReviews(limit = 20) {
  const db = getDb()
  const userId = OWNER_USER_ID
  if (userId !== OWNER_USER_ID) throw new Error('Unauthorized')

  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, userId),
  })
  if (!user) throw new Error('User not found')

  const reviews = await db.query.reviewHistory.findMany({
    where: eq(reviewHistory.userId, user.id),
    orderBy: (r, { desc }) => [desc(r.reviewedAt)],
    limit,
    with: { flashcard: true },
  })

  return reviews
}

export function getOptimalRetention(card: { stability: number; scheduledDays: number }): number {
  const FACTOR = 0.9 ** (1 / -0.5) - 1
  const DECAY = -0.5
  return (1 + FACTOR * card.scheduledDays / card.stability) ** DECAY
}
