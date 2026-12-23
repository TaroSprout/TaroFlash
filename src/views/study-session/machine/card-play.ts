import type { ReviewPlay } from '@type/study-session'
import type { SliceInput } from './step'
import type { SessionFact } from '@/composables/study-session'
import type { Handoff } from './session-handoff'

export type CardPlay = {
  card_id: string
  active_ms: number
  resumed_at: number | null
  revealed_ms: number | null
  flip_backs: number
}

export type PlayClock = { hidden: boolean; card: CardPlay | null }

export type PlayTiming = Omit<ReviewPlay, 'swipe'>

export type PlayFlip = { card_id: string; to_starting_side: boolean }

type HandoffMove = { from: Handoff; to: Handoff }

export const PLAY_START: PlayClock = { hidden: false, card: null }

export function playOn(
  clock: PlayClock,
  { event, facts, at }: Pick<SliceInput, 'event' | 'facts' | 'at'>,
  { from, to }: HandoffMove
): PlayClock {
  if (event.type === 'app-hidden') return playHidden(clock, at)
  if (event.type === 'app-shown') return playShown(clock, at)
  if (event.type === 'flip-in-done') return playFlippedIn(clock, from, at)

  const served = servedIdOf(facts)

  if (served === null) return clock
  if (to.phase !== 'idle') return { ...clock, card: null }

  return playArmed(clock, served, at)
}

function playFlippedIn(clock: PlayClock, from: Handoff, at: Date): PlayClock {
  if (from.phase !== 'flipping-in' && from.phase !== 'turning-up') return clock
  if (clock.card !== null) return clock

  return playArmed(clock, from.incoming_id, at)
}

function playArmed(clock: PlayClock, card_id: string, at: Date): PlayClock {
  const resumed_at = clock.hidden ? null : at.getTime()
  const card: CardPlay = { card_id, active_ms: 0, resumed_at, revealed_ms: null, flip_backs: 0 }

  return { ...clock, card }
}

export function playFlipped(clock: PlayClock, flip: PlayFlip, at: Date): PlayClock {
  const { card } = clock

  if (!card || card.card_id !== flip.card_id) return clock
  if (!flip.to_starting_side) return revealed(clock, card, at)
  if (card.revealed_ms === null) return clock

  return { ...clock, card: { ...card, flip_backs: card.flip_backs + 1 } }
}

function playHidden(clock: PlayClock, at: Date): PlayClock {
  if (clock.hidden) return clock

  const card = clock.card && {
    ...clock.card,
    active_ms: activeMsOf(clock.card, at),
    resumed_at: null
  }

  return { hidden: true, card }
}

function playShown(clock: PlayClock, at: Date): PlayClock {
  if (!clock.hidden) return clock

  const card = clock.card && { ...clock.card, resumed_at: at.getTime() }

  return { hidden: false, card }
}

export function playOf(clock: PlayClock, card_id: string, at: Date): PlayTiming | null {
  const { card } = clock

  if (!card || card.card_id !== card_id) return null

  const total = activeMsOf(card, at)
  const { revealed_ms, flip_backs } = card
  const answer_ms = revealed_ms === null ? null : total - revealed_ms

  return { think_ms: revealed_ms ?? total, answer_ms, flip_backs, help_used: false }
}

function servedIdOf(facts: readonly SessionFact[]): string | null {
  const served = facts
    .filter((fact) => fact.kind === 'card-served' || fact.kind === 'study-started')
    .at(-1)

  return served?.card_id ?? null
}

function revealed(clock: PlayClock, card: CardPlay, at: Date): PlayClock {
  if (card.revealed_ms !== null) return clock

  return { ...clock, card: { ...card, revealed_ms: activeMsOf(card, at) } }
}

function activeMsOf(card: CardPlay, at: Date): number {
  if (card.resumed_at === null) return card.active_ms

  return card.active_ms + Math.max(0, at.getTime() - card.resumed_at)
}
