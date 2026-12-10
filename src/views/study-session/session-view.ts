import type { Grade } from 'ts-fsrs'
import { HAND_POWER_UPS, type HandCharges, type HandKey, type SlottedKey } from '@shared/powerups'
import { bankedClips } from '@shared/rewards'
import { displaySideOf } from './card-flip'
import {
  canPlayHand,
  handChargesOf,
  offeredCardsOf,
  openOfferOf,
  type OfferedCard
} from './session-hand-play'
import { arrivalPreviewOf } from './session-powerups'
import { isPouchOpen } from './session-chrome'
import { editCardOf, type SessionPosition } from './session-position'
import { isBareStage } from './study-stage'
import {
  activeCardOf,
  activeId,
  cardsOf,
  decksOf,
  lifecycleOf,
  nextId,
  recordOf,
  type StudyCard
} from './session-progress'
import type { Handoff } from './session-handoff'
import type { PayoutBeat } from './payout-beat'
import type { ScoreBeat } from './score-beat'
import type { StudyState } from './session-state'
import type { ArrivalPreview, FaceSide, SessionRecord, SessionScore } from './session-record-types'
import type { StudySession } from './session-types'

export type SessionFacet = {
  cards: StudyCard[]
  active_card: StudyCard | undefined
  decks: readonly SessionDeck[]
  can_start: boolean
  loading: boolean
  session_score: SessionScore | null
  session_clips: number | null
  session_loadout: readonly SlottedKey[]
  round_target: number | null
  arrival_preview: ArrivalPreview | null
  hand_offer: OfferedCard[] | null
  hand_offer_key: HandKey | null
  hand_charges: HandCharges
  overdue_ids: readonly number[]
}

export type UiFacet = {
  position: SessionPosition
  can_edit: boolean
  editing: boolean
  pouch_open: boolean
  hand_playable: HandPlayable
  handing_off: boolean
  preview_card: StudyCard | undefined
  preview_side: CardSide
  display_side: CardSide
  primed: Grade | null
  departing: Departing | null
  payout_beat: PayoutBeat
  score_beat: ScoreBeat
  came_from: SessionPosition | null
}

export type StudyView = SessionFacet & UiFacet

type HandPlayable = Partial<Record<HandKey, boolean>>

type RecordFacet = Pick<
  SessionFacet,
  | 'session_score'
  | 'session_clips'
  | 'session_loadout'
  | 'round_target'
  | 'arrival_preview'
  | 'hand_charges'
  | 'overdue_ids'
>

const NO_CHARGES: HandCharges = {}

const NO_PLAYS: HandPlayable = {}

const NO_IDS: readonly number[] = []

const NO_KEYS: readonly SlottedKey[] = []

const NO_RECORD: RecordFacet = {
  session_score: null,
  session_clips: null,
  session_loadout: NO_KEYS,
  round_target: null,
  arrival_preview: null,
  hand_charges: NO_CHARGES,
  overdue_ids: NO_IDS
}

type Departing = { card: StudyCard; side: FaceSide }

export function viewOf(state: StudyState): StudyView {
  const session = sessionViewOf(state.session)
  const ui = uiFacetOf(state)

  return { ...session, ...ui }
}

export function sessionViewOf(session: StudySession): SessionFacet {
  const record = recordOf(session)
  const lifecycle = lifecycleOf(session)
  const cards = cardsOf(session)
  const active_id = record ? activeId(record) : null
  const decks = decksOf(session)

  return {
    cards,
    active_card: cards.find((card) => card.id === active_id),
    decks,
    can_start: lifecycle === 'cover',
    loading: session.status === 'loading',
    hand_offer: offeredCardsOf(session),
    hand_offer_key: offerKeyOf(record),
    ...recordFacetOf(record)
  }
}

function offerKeyOf(record: SessionRecord | null): HandKey | null {
  if (!record) return null

  return openOfferOf(record)?.key ?? null
}

function recordFacetOf(record: SessionRecord | null): RecordFacet {
  if (!record) return NO_RECORD

  return {
    session_score: record.score,
    session_clips: bankedClips(record.score),
    session_loadout: record.powerups?.equipped ?? NO_KEYS,
    round_target: record.target,
    arrival_preview: arrivalPreviewOf(record),
    hand_charges: handChargesOf(record),
    overdue_ids: overdueIdsOf(record)
  }
}

function overdueIdsOf(record: SessionRecord): number[] {
  const dealt = Object.entries(record.dealt)
  const overdue = dealt.filter(([, card]) => card.overdue)

  return overdue.map(([card_id]) => Number(card_id))
}

export function uiFacetOf(state: StudyState): UiFacet {
  const { position, handoff } = state.ui
  const handing_off = isHandingOff(handoff)
  const departing = departingOf(handoff)

  return {
    position,
    can_edit: isBareStage(position, 'studying') && handoff.phase === 'idle',
    editing: editCardOf(position) !== undefined,
    pouch_open: isPouchOpen(position),
    hand_playable: handPlayableOf(state),
    handing_off,
    preview_card: handoff.phase !== 'idle' ? activeCardOf(state.session) : nextCardOf(state),
    preview_side: handoff.phase === 'flipping-in' ? handoff.side : 'cover',
    display_side: departing?.side ?? displaySideOf(state.session, state.ui.flip),
    primed: state.ui.primed,
    departing,
    payout_beat: state.ui.payout,
    score_beat: state.ui.score,
    came_from: state.ui.came_from
  }
}

function handPlayableOf({ session, ui }: StudyState): HandPlayable {
  const record = recordOf(session)
  const active_id = record ? activeId(record) : null

  if (!record || ui.handoff.phase !== 'idle' || ui.flip?.card_id === active_id) return NO_PLAYS

  const playable = HAND_POWER_UPS.map(({ item }) => [item.key, canPlayHand(record, item.key)])

  return Object.fromEntries(playable)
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
