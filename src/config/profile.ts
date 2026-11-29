/** User profile used to ground "How this touches me" impact lines. */
export const PROFILE = {
  location: 'UK',
  roles: [
    'UK-based independent product builder',
    'Hannsfree — operational containment consultancy for owner-operated service businesses',
    'Wattleads — UK lead generation for electricians',
    'AI agency (building with LLMs)',
    'Music production as Kvvon',
    'Serious self-education',
  ],
  priorities: [
    'building useful products',
    'financial resilience',
    'UK policy',
    'evidence-led science',
  ],
  guidance:
    'Never force a connection. If a story has no honest bearing on the profile above, ' +
    'tag Curiosity and say so plainly rather than inventing a link. Avoid flattery and filler.',
} as const

export type Profile = typeof PROFILE
