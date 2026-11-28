import { computed, shallowRef } from 'vue'
import { createEmptyCard, FSRS, type Grade, type RecordLog } from 'ts-fsrs'
import type { PersistedSession } from '@/composables/study-session'
import { emitSfx } from '@/sfx/bus'
import { useSessionEffects, type SessionStep } from './review-ledger'
import { useCardContent } from './card-content'
import { useCardSides } from './card-sides'
import type { AwardEffect } from './use-study-rewards'
import {
  drop,
  restore,
  seed,
  start,
  stop as stopRecord,
  type SessionRecord,
  type Transition
} from '../session-record'
import { grade, scheduleGrade } from '../session-grading'
import {
  activeId,
  cardsOf,
  currentIndex,
  isEnding,
  lifecycleOf,
  nextId,
  resultsOf,
  reviewedCount
} from '../session-progress'
import { restoreInputOf } from '../session-snapshot'

export type StudyCard = Card & { state: ReviewState }

/** A card's save state, separate from whether the user got it right. */
type ReviewState = 'unreviewed' | 'pending' | 'saved' | 'failed'

/** loading -> cover -> studying -> summary. The single lifecycle source. */
export type SessionState = 'loading' | 'cover' | 'studying' | 'summary'

type SessionIdentity = { session_id: string; deck_ids: number[] }

type SessionEngineDeps = {
  /** Per-deck FSRS scheduler for the given card's deck. */
  schedulerFor: (deck_id?: number) => FSRS
  /** Which face the given card's deck opens on (`random` is rolled per card here). */
  startingSideFor: (deck_id?: number) => CardStartingSide
  /** Orders the raw merged cards into the study queue (per-deck + session ordering). */
  orderCards: (cards: Card[]) => Card[]
  /** Called after every state-changing mutation, so the owner can persist. */
  onChange: () => void
  award: (effect: AwardEffect) => void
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
  onChange,
  award
}: SessionEngineDeps) {
  const _record = shallowRef<SessionRecord | null>(null)

  const content = useCardContent()
  const effects = useSessionEffects({
    dispatch: _settle,
    record: () => _record.value,
    award
  })

  const state = computed(() => lifecycleOf(_record.value))
  const is_ending = computed(() => isEnding(_record.value))
  const record = computed(() => _record.value)
  const session_id = computed(() => _record.value?.session_id ?? '')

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

  function setCards(raw: Card[], identity: SessionIdentity) {
    const ordered = orderCards(raw)
    content.setCards(ordered)

    const queue = ordered.map((card) => card.id)
    const seeded = seed({ ...identity, queue })

    sides.reset()
    _commit(seeded)
    onChange()
  }

  function restoreCards(raw: Card[], snapshot: PersistedSession) {
    content.setCards(raw)

    const now = new Date()
    const input = restoreInputOf(snapshot, content.cards.value, now)
    const restored = restore(input)

    sides.reset()
    _commit(restored)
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

    return _settle((record) => grade(record, scheduled))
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
    return _commit(transition)
  }

  function _commit(transition: Transition) {
    _record.value = transition.record

    return effects.run(transition.effects)
  }

  return {
    record,
    session_id,
    state,
    is_ending,
    current_card_side: sides.current_card_side,
    display_side,
    active_card,
    active_card_preview,
    results,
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
