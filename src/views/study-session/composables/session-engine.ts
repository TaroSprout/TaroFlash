import { computed, shallowRef } from 'vue'
import { createEmptyCard, FSRS, type Grade, type RecordLog } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useSessionEffects, type SessionStep } from './review-ledger'
import { useCardContent } from './card-content'
import { useCardSides } from './card-sides'
import {
  drop,
  restore,
  seed,
  start,
  stop as stopRecord,
  type ReviewEntry,
  type SessionRecord,
  type Transition
} from '../session-record'
import { grade, scheduleGrade } from '../session-grading'
import {
  activeId,
  cardsOf,
  currentIndex,
  durableResults as durableResultsOf,
  isEnding,
  lifecycleOf,
  nextId,
  resultsOf,
  reviewedCount
} from '../session-progress'
import type { CardReviewResult } from '@type/study-session'

export type StudyCard = Card & { state: ReviewState }

/** A card's save state, separate from whether the user got it right. */
type ReviewState = 'unreviewed' | 'pending' | 'saved' | 'failed'

/** loading -> cover -> studying -> summary. The single lifecycle source. */
export type SessionState = 'loading' | 'cover' | 'studying' | 'summary'

type PersistedProgress = { card_ids: number[]; results: CardReviewResult[]; completed: boolean }

type SessionEngineDeps = {
  /** Per-deck FSRS scheduler for the given card's deck. */
  schedulerFor: (deck_id?: number) => FSRS
  /** Which face the given card's deck opens on (`random` is rolled per card here). */
  startingSideFor: (deck_id?: number) => CardStartingSide
  /** Orders the raw merged cards into the study queue (per-deck + session ordering). */
  orderCards: (cards: Card[]) => Card[]
  /** The current sitting's identity, minted or restored by the owner. */
  sessionId: () => string
  /** Called after every state-changing mutation, so the owner can persist. */
  onChange: () => void
  onEnded: () => void
}

/**
 * The deck-blind session core: one state machine owning the whole lifecycle
 * (loading -> cover -> studying -> summary), the FSRS queue, card sides, and
 * per-card scheduling. It knows nothing about decks beyond each card's
 * `deck_id`, which it hands to the injected `schedulerFor` / `startingSideFor` —
 * so a merged multi-deck queue schedules each card against its own deck's pacing.
 */
export function useSessionEngine({
  schedulerFor,
  startingSideFor,
  orderCards,
  sessionId,
  onChange,
  onEnded
}: SessionEngineDeps) {
  const _record = shallowRef<SessionRecord | null>(null)

  const content = useCardContent()
  const effects = useSessionEffects({ dispatch: _settle })

  const state = computed(() => lifecycleOf(_record.value))
  const is_ending = computed(() => isEnding(_record.value))

  const cards = computed<StudyCard[]>(() => {
    if (!_record.value) return []

    return cardsOf(_record.value, content.cards.value)
  })

  const _active_id = computed(() => (_record.value ? activeId(_record.value) : null))

  const active_card = computed(() => cards.value.find((c) => c.id === _active_id.value))

  const sides = useCardSides({ startingSideFor, activeCard: () => active_card.value })

  const results = computed(() => (_record.value ? resultsOf(_record.value) : []))

  const reviewed_count = computed(() => (_record.value ? reviewedCount(_record.value) : 0))

  const current_index = computed(() => (_record.value ? currentIndex(_record.value) : 0))

  const next_card = computed(() => {
    const next_id = _record.value ? nextId(_record.value) : null

    return cards.value.find((c) => c.id === next_id)
  })

  /** True through the loading window too, so the cover card is already up when it arrives. */
  const is_cover = computed(() => state.value === 'loading' || state.value === 'cover')

  /** The side the card component renders — only `studying` shows a real side. */
  const display_side = computed<CardSide>(() =>
    state.value === 'studying' ? sides.current_card_side.value : 'cover'
  )

  const active_card_preview = computed<RecordLog | undefined>(() => {
    const id = _active_id.value
    const card = id === null ? undefined : content.cards.value.get(id)

    if (!card) return undefined

    const now = new Date()
    const review = card.review ?? (createEmptyCard(now) as Review)
    return schedulerFor(card.deck_id).repeat(review, now)
  })

  function setCards(raw: Card[]) {
    const ordered = orderCards(raw)
    content.setCards(ordered)

    const queue = ordered.map((card) => card.id)
    const seeded = seed({ session_id: sessionId(), deck_ids: [], queue })

    sides.reset()
    _commit(seeded, null)
    onChange()
  }

  function restoreCards(raw: Card[], persisted: PersistedProgress) {
    content.setCards(raw)

    const queue = persisted.card_ids.filter((id) => content.cards.value.has(id))
    const entries = persisted.results.map(_savedEntry)
    const restored = restore({
      session_id: sessionId(),
      deck_ids: [],
      queue,
      entries,
      completed: persisted.completed
    })

    sides.reset()
    _commit(restored, null)
    onChange()
  }

  /** Transitions from the cover into the active session. `silent` skips the start jingle (refresh-restore). */
  function startSession({ silent = false }: { silent?: boolean } = {}) {
    if (!silent) emitSfx('session.intro')

    sides.reset()
    _apply(start)
  }

  function flipCurrentCard() {
    if (is_ending.value) return

    sides.flip()
  }

  function stop() {
    _settle(stopRecord)
  }

  function dropCard(card_id: number) {
    _apply((record) => drop(record, card_id))
    onChange()
  }

  function reviewCard(rating: Grade) {
    const card = active_card.value

    if (is_ending.value || card?.id === undefined) return

    const scheduler = schedulerFor(card.deck_id)
    const now = new Date()
    const scheduled = scheduleGrade(card, scheduler, rating, now)

    return _settle((record) => {
      const current = _withSessionId(record)
      return grade(current, scheduled)
    })
  }

  function durableResults(): CardReviewResult[] {
    if (!_record.value) return []

    return durableResultsOf(_record.value)
  }

  function _settle(step: SessionStep): Promise<void> | undefined {
    const before = _record.value
    const saving = _apply(step)

    if (_record.value !== before) onChange()

    return saving
  }

  function _apply(step: SessionStep): Promise<void> | undefined {
    const before = _record.value

    if (!before) return undefined

    const transition = step(before)
    return _commit(transition, before)
  }

  function _commit(transition: Transition, before: SessionRecord | null) {
    const { record } = transition
    _record.value = record

    if (record.phase === 'summary' && before?.phase !== 'summary') onEnded()

    return effects.run(transition.effects)
  }

  function _withSessionId(record: SessionRecord): SessionRecord {
    const session_id = sessionId()

    if (record.session_id === session_id) return record

    return { ...record, session_id }
  }

  function _savedEntry(result: CardReviewResult): ReviewEntry {
    const fetched = content.cards.value.get(result.card_id)
    const now = new Date()
    const review = fetched?.review ?? (createEmptyCard(now) as Review)

    return { card_id: result.card_id, result, review, save: 'saved' }
  }

  return {
    state,
    is_ending,
    current_card_side: sides.current_card_side,
    display_side,
    active_card,
    active_card_preview,
    results,
    durableResults,
    cards,
    reviewed_count,
    current_index,
    is_starting_side: sides.is_starting_side,
    next_card,
    is_cover,
    setCards,
    restoreCards,
    startSession,
    startingSideForCard: sides.startingSideForCard,
    flipCurrentCard,
    stop,
    reviewCard,
    dropCard,
    updateCard: content.updateCard
  }
}
