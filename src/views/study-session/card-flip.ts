import { indexDecks } from './deck-index'
import { hasPendingChoice } from './session-powerups'
import { activeCardOf, decksOf, isEnding, lifecycleOf, recordOf } from './session-progress'
import type { FaceSide } from './session-record-types'
import { droppedOnServe } from './session-facts'
import type { StudySession } from './session-types'
import type { SfxEffect } from './screen-effects'
import { NO_EFFECTS, type SliceInput, type Step } from './step'

export type Flip = { card_id: number; side: FaceSide }

type FlipStep = Step<Flip | null, SfxEffect>

const START_SFX: SfxEffect = { kind: 'sfx', id: 'session.intro' }

export function startingSideOf(session: StudySession, card: Card | undefined): FaceSide {
  if (!card) return 'front'

  const decks = decksOf(session)
  const setting = indexDecks(decks).startingSideFor(card.deck_id)

  if (setting !== 'random') return setting

  return recordOf(session)?.sides[card.id] ?? 'front'
}

export function faceSideOf(session: StudySession, flip: Flip | null): FaceSide {
  const active = activeCardOf(session)

  if (flip && flip.card_id === active?.id) return flip.side

  return startingSideOf(session, active)
}

export function displaySideOf(session: StudySession, flip: Flip | null): CardSide {
  if (lifecycleOf(session) !== 'studying' || hasPendingChoice(session)) return 'cover'

  return faceSideOf(session, flip)
}

export function flipOn(flip: Flip | null, { facts }: Pick<SliceInput, 'facts'>): Flip | null {
  return droppedOnServe(flip, facts)
}

export function flipStep(session: StudySession, flip: Flip | null): FlipStep {
  if (isEnding(session)) return { state: flip, effects: NO_EFFECTS }

  const active = activeCardOf(session)
  const side = faceSideOf(session, flip)
  const sfx = flipSfx(side === startingSideOf(session, active))

  if (!active) return { state: flip, effects: [sfx] }

  return { state: { card_id: active.id, side: otherSide(side) }, effects: [sfx] }
}

export function startStep(): FlipStep {
  return { state: null, effects: [START_SFX] }
}

export function flipSfx(at_start: boolean): SfxEffect {
  return { kind: 'sfx', id: at_start ? 'card.flip-away' : 'card.flip-back' }
}

function otherSide(side: FaceSide): FaceSide {
  return side === 'front' ? 'back' : 'front'
}
