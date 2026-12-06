import type { Grade, RecordLog } from 'ts-fsrs'
import type { HandCharges, SlottedKey } from '@shared/powerups'
import { bankedClips } from '@shared/rewards'
import type { PayoutTally } from '@/components/rewards'
import type { CardReviewResult } from '@type/study-session'
import { displaySideOf } from './card-flip'
import { indexDecks } from './deck-index'
import { previewGrades } from './session-grading'
import { handChargesOf, offeredCardsOf, type OfferedCard } from './session-hand-play'
import {
  categorySelectionOf,
  modeKindOf,
  summaryEditorOf,
  type CategorySelection,
  type SummaryEditor
} from './category-view'
import { openCategoryOf } from './session-chrome'
import {
  categoryViewOf,
  editCardOf,
  isBareStudying,
  type SessionPosition
} from './session-position'
import {
  activeCardOf,
  activeId,
  cardsOf,
  currentIndex,
  decksOf,
  lifecycleOf,
  nextId,
  recordOf,
  resultsOf,
  type StudyCard
} from './session-progress'
import type { Handoff } from './session-handoff'
import type { StudyState } from './session-state'
import type { PreviewAt } from './rating-preview'
import type { FaceSide, SessionScore } from './session-record-types'
import { aggregateSession, type SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './session-types'

export type SessionFacet = {
  cards: StudyCard[]
  active_card: StudyCard | undefined
  results: CardReviewResult[]
  decks: readonly SessionDeck[]
  current_index: number
  is_cover: boolean
  can_start: boolean
  loading: boolean
  saving: boolean
  payout_tally: PayoutTally
  session_score: SessionScore | null
  session_clips: number | null
  session_loadout: readonly SlottedKey[]
  hand_offer: OfferedCard[] | null
  hand_charges: HandCharges
}

export type UiFacet = CategorySelection &
  SummaryEditor & {
    position: SessionPosition
    can_edit: boolean
    editing: boolean
    is_selecting: boolean
    open_category: SummaryCategory | null
    handing_off: boolean
    preview_card: StudyCard | undefined
    preview_side: CardSide
    display_side: CardSide
    primed: Grade | null
    departing: Departing | null
  }

export type StudyView = SessionFacet &
  UiFacet & {
    rating_preview: RecordLog | undefined
  }

const NO_CHARGES: HandCharges = {}

type Flinging = Extract<Handoff, { phase: 'flinging' }>

type Departing = { card: StudyCard; side: FaceSide }

type PreviewSource = { session: StudySession; preview_at: PreviewAt | null; handoff: Handoff }

export function viewOf(state: StudyState): StudyView {
  const session = sessionViewOf(state.session)
  const ui = uiFacetOf(state)
  const rating_preview = ratingPreviewOf({
    session: state.session,
    preview_at: state.ui.preview_at,
    handoff: state.ui.handoff
  })

  return { ...session, ...ui, rating_preview }
}

export function sessionViewOf(session: StudySession): SessionFacet {
  const record = recordOf(session)
  const lifecycle = lifecycleOf(session)
  const cards = cardsOf(session)
  const active_id = record ? activeId(record) : null
  const results = record ? resultsOf(record) : []
  const decks = decksOf(session)

  return {
    cards,
    active_card: cards.find((card) => card.id === active_id),
    results,
    decks,
    current_index: record ? currentIndex(record) : 0,
    is_cover: lifecycle === 'loading' || lifecycle === 'cover',
    can_start: lifecycle === 'cover',
    loading: session.status === 'loading',
    saving: session.status === 'live' && session.saving,
    payout_tally: payoutTallyOf(results, decks),
    session_score: record ? record.score : null,
    session_clips: record ? bankedClips(record.score) : null,
    session_loadout: record ? record.loadout : [],
    hand_offer: offeredCardsOf(session),
    hand_charges: record ? handChargesOf(record) : NO_CHARGES
  }
}

export function uiFacetOf(state: StudyState): UiFacet {
  const { position, handoff } = state.ui
  const handing_off = isHandingOff(handoff)
  const departing = departingOf(handoff)
  const category = categoryViewOf(position)
  const selection = categorySelectionOf(state.session, category)

  return {
    ...selection,
    position,
    can_edit: isBareStudying(position) && handoff.phase === 'idle',
    editing: editCardOf(position) !== undefined,
    is_selecting: modeKindOf(category) === 'selecting',
    open_category: openCategoryOf(position),
    ...summaryEditorOf(state.session, category),
    handing_off,
    preview_card: handoff.phase !== 'idle' ? activeCardOf(state.session) : nextCardOf(state),
    preview_side: handoff.phase === 'flipping-in' ? handoff.side : 'cover',
    display_side: departing?.side ?? displaySideOf(state.session, state.ui.flip),
    primed: state.ui.primed,
    departing
  }
}

export function ratingPreviewOf({
  session,
  preview_at,
  handoff
}: PreviewSource): RecordLog | undefined {
  if (handoff.phase === 'flinging') return outgoingPreviewOf(session, handoff)

  const active = activeCardOf(session)

  if (!active || preview_at?.card_id !== active.id) return undefined

  return previewFor(session, active, preview_at.at)
}

function payoutTallyOf(results: CardReviewResult[], decks: readonly SessionDeck[]): PayoutTally {
  const { thresholdFor } = indexDecks(decks)
  const tally = aggregateSession(results, thresholdFor)

  return {
    correct: tally.groups.correct.length,
    total: tally.total,
    new_count: tally.groups.new.length
  }
}

function outgoingPreviewOf(session: StudySession, handoff: Flinging): RecordLog | undefined {
  if (!handoff.preview_at) return undefined

  return previewFor(session, handoff.outgoing, handoff.preview_at.at)
}

function previewFor(session: StudySession, card: StudyCard, at: Date): RecordLog {
  const decks = decksOf(session)
  const scheduler = indexDecks(decks).schedulerFor(card.deck_id)

  return previewGrades(card, scheduler, at)
}

function departingOf(handoff: Handoff): Departing | null {
  if (handoff.phase !== 'flinging') return null

  return { card: handoff.outgoing, side: handoff.side }
}

function isHandingOff(handoff: Handoff): boolean {
  return handoff.phase !== 'idle' && handoff.phase !== 'flinging'
}

function nextCardOf(state: StudyState): StudyCard | undefined {
  const record = recordOf(state.session)
  const next_id = record ? nextId(record) : null

  if (next_id === null) return undefined

  return cardsOf(state.session).find((card) => card.id === next_id)
}
