import { indexDecks } from './deck-index'
import { activeCardOf, decksOf, isEnding, lifecycleOf, recordOf } from './session-progress'
import type { FaceSide } from './session-record-types'
import type { StudySession } from './session-types'
import {
  NO_EFFECTS,
  type CommandEffect,
  type SessionArrival,
  type SfxEffect,
  type Step
} from './presenter-effects'

export type Flip = { card_id: number; side: FaceSide }

type FlipStep = Step<Flip | null, SfxEffect | CommandEffect>

const START_SFX: SfxEffect = { kind: 'sfx', id: 'session.intro' }

const START: CommandEffect = { kind: 'command', command: { type: 'start' } }

export function startingSideOf(session: StudySession, card: Card | undefined): FaceSide {
  if (!card) return 'front'

  const decks = decksOf(session)
  const setting = indexDecks(decks).startingSideFor(card.deck_id)

  if (setting !== 'random') return setting

  return recordOf(session)?.sides[card.id] ?? 'front'
}

function faceSideOf(session: StudySession, flip: Flip | null): FaceSide {
  const active = activeCardOf(session)

  if (flip && flip.card_id === active?.id) return flip.side

  return startingSideOf(session, active)
}

export function displaySideOf(session: StudySession, flip: Flip | null): CardSide {
  if (lifecycleOf(session) !== 'studying') return 'cover'

  return faceSideOf(session, flip)
}

export function flipOn(flip: Flip | null, { facts }: Pick<SessionArrival, 'facts'>): Flip | null {
  if (!flip || !facts.some((fact) => fact.kind === 'card-served')) return flip

  return null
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
  return { state: null, effects: [START_SFX, START] }
}

export function flipSfx(at_start: boolean): SfxEffect {
  return { kind: 'sfx', id: at_start ? 'card.flip-away' : 'card.flip-back' }
}

function otherSide(side: FaceSide): FaceSide {
  return side === 'front' ? 'back' : 'front'
}
