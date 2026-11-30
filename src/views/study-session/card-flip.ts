import { indexDecks } from './deck-index'
import { activeCardOf, decksOf, isEnding, lifecycleOf, recordOf } from './session-progress'
import {
  categoryViewOf,
  type CategoryMode,
  type CategoryView,
  type SessionPosition
} from './session-position'
import type { FaceSide } from './session-record'
import type { StudySession } from './study-session'
import type { PresentEffect, PresentState, Presented } from './session-presenter'

export type Flip = { card_id: number; side: FaceSide }

type EditingMode = Extract<CategoryMode, { kind: 'editing' }>

const NO_EFFECTS: readonly PresentEffect[] = []

const START_SFX: PresentEffect = { kind: 'sfx', id: 'session.intro' }

export function startingSideOf(session: StudySession, card: Card | undefined): FaceSide {
  if (!card) return 'front'

  const decks = decksOf(session)
  const setting = indexDecks(decks).startingSideFor(card.deck_id)

  if (setting !== 'random') return setting

  return recordOf(session)?.sides[card.id] ?? 'front'
}

export function faceSideOf(state: PresentState): FaceSide {
  const active = activeCardOf(state.session)
  const { flip } = state

  if (flip && flip.card_id === active?.id) return flip.side

  return startingSideOf(state.session, active)
}

export function displaySideOf(state: PresentState): CardSide {
  if (lifecycleOf(state.session) !== 'studying') return 'cover'

  return faceSideOf(state)
}

export function flipStep(state: PresentState): Presented {
  const category = categoryViewOf(state.position)

  if (category?.mode.kind === 'editing') return editorFlipStep(state, category, category.mode)

  return studyFlipStep(state)
}

function studyFlipStep(state: PresentState): Presented {
  if (isEnding(state.session)) return { state, effects: NO_EFFECTS }

  const active = activeCardOf(state.session)
  const side = faceSideOf(state)
  const at_start = side === startingSideOf(state.session, active)
  const sfx = flipSfx(at_start)

  if (!active) return { state, effects: [sfx] }

  const flip: Flip = { card_id: active.id, side: otherSide(side) }

  return { state: { ...state, flip }, effects: [sfx] }
}

function editorFlipStep(state: PresentState, view: CategoryView, mode: EditingMode): Presented {
  const sfx = flipSfx(mode.side === 'front')
  const editing: EditingMode = { ...mode, side: otherSide(mode.side) }
  const position: SessionPosition = { phase: 'summary', view: { ...view, mode: editing } }

  return { state: { ...state, position }, effects: [sfx] }
}

function flipSfx(at_start: boolean): PresentEffect {
  return { kind: 'sfx', id: at_start ? 'card.flip-away' : 'card.flip-back' }
}

function otherSide(side: FaceSide): FaceSide {
  return side === 'front' ? 'back' : 'front'
}

export function startStep(state: PresentState): Presented {
  const start: PresentEffect = { kind: 'command', command: { type: 'start' } }

  return { state: { ...state, flip: null }, effects: [START_SFX, start] }
}
