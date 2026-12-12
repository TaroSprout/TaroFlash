import type { Grade } from 'ts-fsrs'
import type { RunClimb } from '@type/study-session'
import type { HandCharges, PowerUpKey, SlottedKey } from '@shared/powerups'
import type { StudyBonus } from '@shared/rewards'
import {
  overdueIdsOf,
  roundLoadout,
  roundLoot,
  roundScore,
  targetOf,
  type ArrivalPreview,
  type RoundScore
} from '@shared/round'
import { FRESH_CLIMB } from '@/utils/run/defaults'
import { displaySideOf } from './card-flip'
import {
  chargesLeftOf,
  pendingChoiceViewOf,
  playableOf,
  type HandPlayable,
  type PendingChoiceView
} from './session-powerup-view'
import {
  arrivalPreviewOf,
  activeCardOf,
  activeId,
  cardsOf,
  decksOf,
  handLeftOf,
  lifecycleOf,
  nextId,
  recordBonuses,
  recordClips,
  recordOf,
  type StudyCard,
  type FaceSide,
  type HandLeft,
  type SessionRecord,
  type StudySession
} from '@/composables/study-session'
import { isPouchOpen } from './session-chrome'
import { editCardOf, type SessionPosition } from './session-position'
import { isBareStage } from './study-stage'
import { isCardAway, type Handoff } from './session-handoff'
import type { PayoutBeat } from './payout-beat'
import type { RoundReturn } from './round-return'
import type { ScoreBeat } from './score-beat'
import type { StudyState } from './session-state'

export type SessionFacet = {
  cards: StudyCard[]
  active_card: StudyCard | undefined
  decks: readonly SessionDeck[]
  can_start: boolean
  loading: boolean
  session_score: RoundScore | null
  session_clips: number | null
  round_bonuses: readonly StudyBonus[]
  round_loot: readonly PowerUpKey[]
  session_loadout: readonly SlottedKey[]
  round_target: number | null
  run_climb: RunClimb
  run_loaded: boolean
  arrival_preview: ArrivalPreview | null
  pending_choice: PendingChoiceView | null
  hand_charges: HandCharges
  overdue_ids: readonly number[]
  hand_left: HandLeft | null
}

export type UiFacet = {
  position: SessionPosition
  can_edit: boolean
  editing: boolean
  pouch_open: boolean
  hand_playable: HandPlayable
  handing_off: boolean
  card_away: boolean
  preview_card: StudyCard | undefined
  preview_side: CardSide
  display_side: CardSide
  primed: Grade | null
  departing: Departing | null
  payout_beat: PayoutBeat
  score_beat: ScoreBeat
  came_from: SessionPosition | null
  round_return: RoundReturn
  can_deal: boolean
}

export type StudyView = SessionFacet & UiFacet

type RecordFacet = Pick<
  SessionFacet,
  | 'session_score'
  | 'session_clips'
  | 'round_bonuses'
  | 'round_loot'
  | 'session_loadout'
  | 'round_target'
  | 'arrival_preview'
  | 'hand_charges'
  | 'overdue_ids'
  | 'hand_left'
>

const NO_CHARGES: HandCharges = {}

const NO_PLAYS: HandPlayable = {}

const NO_IDS: readonly number[] = []

const NO_KEYS: readonly SlottedKey[] = []

const NO_BONUSES: readonly StudyBonus[] = []

const NO_LOOT: readonly PowerUpKey[] = []

const NO_RECORD: RecordFacet = {
  session_score: null,
  session_clips: null,
  round_bonuses: NO_BONUSES,
  round_loot: NO_LOOT,
  session_loadout: NO_KEYS,
  round_target: null,
  arrival_preview: null,
  hand_charges: NO_CHARGES,
  overdue_ids: NO_IDS,
  hand_left: null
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
  const run_climb = climbOf(session)

  return {
    cards,
    active_card: cards.find((card) => card.id === active_id),
    decks,
    run_climb,
    run_loaded: session.status === 'live',
    can_start: lifecycle === 'cover',
    loading: session.status === 'loading',
    pending_choice: pendingChoiceViewOf(session),
    ...recordFacetOf(record)
  }
}

function climbOf(session: StudySession): RunClimb {
  return session.status === 'released' ? FRESH_CLIMB : session.climb
}

function recordFacetOf(record: SessionRecord | null): RecordFacet {
  if (!record) return NO_RECORD

  return {
    session_score: roundScore(record.round),
    session_clips: recordClips(record),
    round_bonuses: recordBonuses(record),
    round_loot: roundLoot(record.session_id, record.round),
    session_loadout: roundLoadout(record.round),
    round_target: targetOf(record.round),
    arrival_preview: arrivalPreviewOf(record),
    hand_charges: chargesLeftOf(record),
    overdue_ids: overdueIdsOf(record.round),
    hand_left: handLeftOf(record)
  }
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
    card_away: isCardAway(handoff),
    preview_card: previewCardOf(state),
    preview_side: handoff.phase === 'flipping-in' ? handoff.side : 'cover',
    display_side: stageSideOf(state),
    primed: state.ui.primed,
    departing,
    payout_beat: state.ui.payout,
    score_beat: state.ui.score,
    came_from: state.ui.came_from,
    round_return: state.ui.round_return,
    can_deal: lifecycleOf(state.session) === 'cover' && state.ui.round_return === null
  }
}

function handPlayableOf({ session, ui }: StudyState): HandPlayable {
  const record = recordOf(session)
  const active_id = record ? activeId(record) : null

  if (!record || ui.handoff.phase !== 'idle' || ui.flip?.card_id === active_id) return NO_PLAYS

  return playableOf(record)
}

function departingOf(handoff: Handoff): Departing | null {
  if (handoff.phase !== 'flinging') return null

  return { card: handoff.outgoing, side: handoff.side }
}

function isHandingOff(handoff: Handoff): boolean {
  return handoff.phase !== 'idle' && handoff.phase !== 'flinging' && !isCardAway(handoff)
}

function stageSideOf({ session, ui }: StudyState): CardSide {
  if (ui.handoff.phase === 'flinging') return ui.handoff.side
  if (ui.handoff.phase === 'returning') return 'cover'

  return displaySideOf(session, ui.flip)
}

function previewCardOf(state: StudyState): StudyCard | undefined {
  const { handoff } = state.ui

  if (handoff.phase === 'idle' || isCardAway(handoff)) return nextCardOf(state)

  return activeCardOf(state.session)
}

function nextCardOf(state: StudyState): StudyCard | undefined {
  const record = recordOf(state.session)
  const next_id = record ? nextId(record) : null

  if (next_id === null) return undefined

  return cardsOf(state.session).find((card) => card.id === next_id)
}
