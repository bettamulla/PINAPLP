import { z } from 'zod'
import { analyzeJson, completeText } from '@/lib/llm'

// Schemas for structured outputs
export const ArticleAnalysisSchema = z.object({
  whatHappened: z.string(),
  whyItMatters: z.string(),
  whatHappensNext: z.string(),
  confidence: z.string(),
  keyEntities: z.array(z.string()),
  topics: z.array(z.string()),
  importanceScore: z.number().min(0).max(10),
})

export const PredictionAnalysisSchema = z.object({
  supportingArguments: z.array(z.string()),
  opposingArguments: z.array(z.string()),
  keyAssumptions: z.array(z.string()),
  risks: z.array(z.string()),
  suggestedConfidence: z.number().min(0).max(100),
  resolutionCriteria: z.string(),
})

export const StorylineUpdateSchema = z.object({
  shouldCreateNewStoryline: z.boolean(),
  suggestedTitle: z.string().optional(),
  suggestedDescription: z.string().optional(),
  matchingStorylineId: z.string().optional(),
  confidence: z.number().min(0).max(1),
})

export const FlashcardGenerationSchema = z.object({
  cards: z.array(z.object({
    question: z.string(),
    answer: z.string(),
    category: z.string(),
    tags: z.array(z.string()),
  })),
})

export const PerspectiveAnalysisSchema = z.object({
  headlineDifference: z.string(),
  framingDifference: z.string(),
  factsEmphasizedA: z.array(z.string()),
  factsEmphasizedB: z.array(z.string()),
  factsOmittedA: z.array(z.string()),
  factsOmittedB: z.array(z.string()),
  interpretationDifference: z.string(),
  agreementAreas: z.array(z.string()),
  disagreementAreas: z.array(z.string()),
  biasAssessment: z.string(),
})

export type ArticleAnalysis = z.infer<typeof ArticleAnalysisSchema>
export type PredictionAnalysis = z.infer<typeof PredictionAnalysisSchema>
export type StorylineUpdate = z.infer<typeof StorylineUpdateSchema>
export type FlashcardGeneration = z.infer<typeof FlashcardGenerationSchema>
export type PerspectiveAnalysis = z.infer<typeof PerspectiveAnalysisSchema>

export async function analyzeArticle(
  title: string,
  content: string,
  source: string,
): Promise<ArticleAnalysis> {
  const prompt = `You are a senior intelligence analyst. Analyze the following news article and provide structured analysis for a personal intelligence platform. Focus on factual accuracy, strategic implications, and forward-looking assessment. Distinguish clearly between verified facts, analysis, and speculation.

Article Title: ${title}
Source: ${source}
Content: ${content}

Return JSON with: whatHappened (string), whyItMatters (string), whatHappensNext (string), confidence (string), keyEntities (string[]), topics (string[]), importanceScore (number 0-10).`

  const result = await analyzeJson(prompt, ArticleAnalysisSchema)
  return result.data
}

export async function analyzePrediction(
  statement: string,
  reasoning: string,
  opposingArgument: string,
  contextArticles: string[],
): Promise<PredictionAnalysis> {
  const prompt = `You are a superforecasting expert. Analyze the prediction and provide structured assessment to help the user calibrate their confidence. Be rigorous, identify hidden assumptions, and suggest concrete resolution criteria.

Prediction: ${statement}
User's Reasoning: ${reasoning}
User's Opposing Argument: ${opposingArgument}
Context Articles: ${contextArticles.join('\n\n')}

Return JSON with: supportingArguments (string[]), opposingArguments (string[]), keyAssumptions (string[]), risks (string[]), suggestedConfidence (number 0-100), resolutionCriteria (string).`

  const result = await analyzeJson(prompt, PredictionAnalysisSchema)
  return result.data
}

export async function updateStoryline(
  newArticleTitle: string,
  newArticleContent: string,
  existingStorylines: { id: string; title: string; description: string; currentStatus: string }[],
): Promise<StorylineUpdate> {
  const prompt = `You are an intelligence analyst managing storyline clusters. Determine if a new article belongs to an existing storyline or warrants a new one. Be conservative - only match when there's clear topical continuity, not just keyword overlap.

New Article: ${newArticleTitle}
Content: ${newArticleContent}

Existing Storylines:
${existingStorylines.map((s) => `- ${s.id}: ${s.title} - ${s.description} (Status: ${s.currentStatus})`).join('\n')}

Return JSON with: shouldCreateNewStoryline (boolean), suggestedTitle (string optional), suggestedDescription (string optional), matchingStorylineId (string optional), confidence (number 0-1).`

  const result = await analyzeJson(prompt, StorylineUpdateSchema)
  return result.data
}

export async function generateFlashcards(
  articleTitle: string,
  articleContent: string,
  analysis: ArticleAnalysis,
): Promise<FlashcardGeneration> {
  const prompt = `You are an expert in spaced repetition learning design. Create high-quality flashcards that test meaningful understanding, not rote memorization. Focus on concepts, relationships, implications, and analytical frameworks. Each card should be answerable in one sentence.

Article: ${articleTitle}
Content: ${articleContent}
Analysis: ${JSON.stringify(analysis)}

Return JSON with: cards (array of {question, answer, category, tags:string[]}), 3-5 cards.`

  const result = await analyzeJson(prompt, FlashcardGenerationSchema)
  return result.data
}

export async function comparePerspectives(
  articleA: { title: string; content: string; source: string },
  articleB: { title: string; content: string; source: string },
): Promise<PerspectiveAnalysis> {
  const prompt = `You are a media analysis expert. Compare two articles covering the same event. Identify genuine factual disagreements vs editorial emphasis differences. Never label outlets as biased - only describe observable differences in framing, selection, and interpretation.

Article A (${articleA.source}): ${articleA.title}
${articleA.content}

Article B (${articleB.source}): ${articleB.title}
${articleB.content}

Return JSON with: headlineDifference, framingDifference, factsEmphasizedA, factsEmphasizedB, factsOmittedA, factsOmittedB, interpretationDifference (strings), agreementAreas, disagreementAreas (string[]), biasAssessment (string).`

  const result = await analyzeJson(prompt, PerspectiveAnalysisSchema)
  return result.data
}

export async function chatWithAssistant(
  userMessage: string,
  context: {
    savedArticles: string[]
    briefings: string[]
    storylines: string[]
    predictions: string[]
    flashcards: string[]
    conversations: { role: string; content: string }[]
  },
  ragItems: { title: string; content: string; similarity: number; source: 'semantic' | 'saved' }[] = [],
): Promise<{ response: string; citations: string[] }> {
  const semanticContext = ragItems.length > 0
    ? `\nSemantically Relevant Articles:\n${ragItems.map((item) => `Title: ${item.title}\nContent: ${item.content}\nSimilarity: ${item.similarity.toFixed(2)}\n`).join('---\n')}`
    : ''

  const prompt = `You are SIGNAL's AI assistant. You have access to the user's personal intelligence ecosystem. Answer questions by synthesizing across their accumulated knowledge and relevant information retrieved through semantic search. Cite sources precisely. Distinguish historical information from current developments. Challenge assumptions when appropriate.

User Question: ${userMessage}

Context:
Saved Articles: ${context.savedArticles.join('; ')}
Recent Briefings: ${context.briefings.join('; ')}
Active Storylines: ${context.storylines.join('; ')}
Predictions: ${context.predictions.join('; ')}
Flashcards: ${context.flashcards.join('; ')}
Conversation History: ${context.conversations.slice(-5).map((c) => `${c.role}: ${c.content}`).join('\n')}
${semanticContext}

Provide a helpful, well-cited response that references both the user's personal context and semantically relevant articles.`

  const result = await completeText(prompt, { useAssistantModel: true })
  return { response: result.text, citations: ragItems.map((item) => item.title) }
}
