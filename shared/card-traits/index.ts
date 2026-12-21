export const LEARNING_REVIEW_LIMIT = 2

export const MATURE_DAYS = 21

export type TraitCard = {
  before_interval: number
  learning: boolean
  overdue: boolean
  hard: boolean
}

export type CardTrait = 'learning' | 'mature' | 'hard' | 'overdue'

export function isLearningAt(reviews: number): boolean {
  return reviews <= LEARNING_REVIEW_LIMIT
}

export function isLearning({ learning }: Pick<TraitCard, 'learning'>): boolean {
  return learning
}

export function isMature({ before_interval }: Pick<TraitCard, 'before_interval'>): boolean {
  return before_interval >= MATURE_DAYS
}

export function isHard({ hard }: Pick<TraitCard, 'hard'>): boolean {
  return hard
}

export function isOverdue({ overdue }: Pick<TraitCard, 'overdue'>): boolean {
  return overdue
}

const TRAITS: readonly { trait: CardTrait; matches: (card: TraitCard) => boolean }[] = [
  { trait: 'learning', matches: isLearning },
  { trait: 'mature', matches: isMature },
  { trait: 'hard', matches: isHard },
  { trait: 'overdue', matches: isOverdue }
]

export function traitsOf(card: TraitCard): CardTrait[] {
  return TRAITS.filter(({ matches }) => matches(card)).map(({ trait }) => trait)
}
