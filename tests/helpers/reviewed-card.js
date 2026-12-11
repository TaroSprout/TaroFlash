import { State, createEmptyCard } from 'ts-fsrs'

const DAY = 86_400_000

export function reviewedCard(
  now,
  {
    id = 7,
    deck_id = 1,
    state = State.Review,
    days = 4,
    stability = 10,
    difficulty = 5,
    reps = 3,
    lapses = 0,
    scheduled_days = 0,
    last_review
  } = {}
) {
  const review = {
    ...createEmptyCard(now),
    state,
    stability,
    difficulty,
    reps,
    lapses,
    scheduled_days,
    last_review: last_review === undefined ? new Date(now.getTime() - days * DAY) : last_review
  }

  return { id, deck_id, review }
}
