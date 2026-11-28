import { ref, computed, shallowRef, readonly } from 'vue'
import { createEmptyCard, FSRS, Rating, type Grade, type RecordLog } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useReviewLedger } from './review-ledger'
import type { CardReviewResult } from '@type/study-session'

export type StudyCard = Card & { state: ReviewState }

/** A card's save state, separate from whether the user got it right. */
type ReviewState = 'unreviewed' | 'pending' | 'saved' | 'failed'

/**
 * How long the summary waits for still-pending saves to confirm once the last
 * card is reviewed. Anything unresolved at the deadline is treated as `failed`
 * so the summary is never held on a stalled network.
 */
// Trap: unconfirmed review loss
const SUMMARY_HOLD_MS = 1000

/** loading -> cover -> studying -> summary. The single lifecycle source. */
export type SessionState = 'loading' | 'cover' | 'studying' | 'summary'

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
  const _ending = ref(false)

  const state = ref<SessionState>('loading')
  const current_card_side = ref<'front' | 'back'>('front')

  const _raw_cards = shallowRef<Card[]>([])
  const _cards_in_deck = shallowRef<StudyCard[]>([])
  const _active_card_id = shallowRef<number | null>(null)
  const results = shallowRef<CardReviewResult[]>([])

  const ledger = useReviewLedger({ cards: _cards_in_deck, results, onChange })

  /**
   * Memoized per card so a `random` deck's rolled side stays stable — otherwise
   * the preview card's intro flip could disagree with the side it opens on.
   */
  const _rolled_sides = new Map<number, 'front' | 'back'>()

  const cards = computed(() => _cards_in_deck.value)

  const active_card = computed(() => {
    if (_active_card_id.value === null) return undefined

    return cards.value.find((c) => c.id === _active_card_id.value)
  })

  /** Counts `pending` through `saved`; a `failed` save drops back out and is re-served later. */
  const reviewed_count = computed(
    () => cards.value.filter((c) => c.state === 'pending' || c.state === 'saved').length
  )

  const current_index = computed(() => {
    if (!active_card.value) return cards.value.length

    return cards.value.findIndex((c) => c.id === active_card.value!.id)
  })

  const next_card = computed(() =>
    cards.value.slice(current_index.value + 1).find((c) => c.state === 'unreviewed')
  )

  /** True through the loading window too, so the cover card is already up when it arrives. */
  const is_cover = computed(() => state.value === 'loading' || state.value === 'cover')

  const active_starting_side = computed<'front' | 'back'>(() =>
    startingSideForCard(active_card.value)
  )

  const is_starting_side = computed(() => current_card_side.value === active_starting_side.value)

  /** The side the card component renders — only `studying` shows a real side. */
  const display_side = computed<CardSide>(() =>
    state.value === 'studying' ? current_card_side.value : 'cover'
  )

  /**
   * FSRS scheduling preview for the active card only, computed fresh against
   * `new Date()` whenever `active_card` changes identity — using that card's own
   * deck scheduler. Lazy per active card keeps the "now" baseline close to when
   * the preview is shown (bulk-precomputed previews drifted negative late in a
   * long session).
   */
  const active_card_preview = computed<RecordLog | undefined>(() => {
    if (!active_card.value) return undefined

    const review = active_card.value.review ?? (createEmptyCard(new Date()) as Review)
    return schedulerFor(active_card.value.deck_id).repeat(review, new Date())
  })

  function setCards(raw: Card[]) {
    _raw_cards.value = raw
    results.value = []

    const ordered = orderCards(_raw_cards.value)
    _cards_in_deck.value = ordered.map(_setupCard)

    _active_card_id.value = _nextUnreviewedId()
    if (active_card.value) state.value = 'cover'
    else _enterSummary()
    onChange()
  }

  /**
   * Rebuilds the session from a sessionStorage snapshot after a refresh. `raw`
   * is the whole locked queue, fetched by id so newly-due cards can't leak in.
   * Only cards whose save durably confirmed are carried in `persisted.results`,
   * so they're the only ones stamped `saved` (the summary renders them); a card
   * whose save was still pending or had failed isn't persisted, so it comes
   * back `unreviewed` and is re-served rather than silently marked done. Lands
   * on the cover — the owner decides whether to jump straight into studying.
   */
  function restoreCards(
    raw: Card[],
    persisted: { card_ids: number[]; results: CardReviewResult[]; completed: boolean }
  ) {
    const saved_ids = new Set(persisted.results.map((r) => r.card_id))
    const fetched_by_id = new Map(raw.map((c) => [c.id, c]))

    _raw_cards.value = raw
    results.value = persisted.results

    _cards_in_deck.value = persisted.card_ids.flatMap((id): StudyCard[] => {
      const card = fetched_by_id.get(id)

      if (!card) return []

      if (!saved_ids.has(id)) return [_setupCard(card)]

      return [{ ..._setupCard(card), state: 'saved' }]
    })

    _active_card_id.value = _nextUnreviewedId()
    if (persisted.completed || !active_card.value) _enterSummary()
    else state.value = 'cover'
    onChange()
  }

  /** Transitions from the cover into the active session. `silent` skips the start jingle (refresh-restore). */
  function startSession({ silent = false }: { silent?: boolean } = {}) {
    if (!silent) emitSfx('session.intro')
    current_card_side.value = active_starting_side.value
    state.value = 'studying'
  }

  /**
   * The face `card` opens on, resolving its deck's `random` to a concrete side.
   * Stable per card: the controller calls this for the incoming preview card's
   * intro flip, and the engine reads the same answer when that card goes active.
   */
  function startingSideForCard(card?: StudyCard): 'front' | 'back' {
    if (!card) return 'front'

    const setting = startingSideFor(card.deck_id)

    if (setting !== 'random') return setting

    const rolled = _rolled_sides.get(card.id) ?? (Math.random() < 0.5 ? 'front' : 'back')
    _rolled_sides.set(card.id, rolled)
    return rolled
  }

  function flipCurrentCard() {
    if (_ending.value) return

    emitSfx(is_starting_side.value ? 'card.flip-away' : 'card.flip-back')
    current_card_side.value = current_card_side.value === 'front' ? 'back' : 'front'
  }

  /**
   * Advance to the next unreviewed card, resetting to its starting side; end the
   * session when none remain. The single advance path shared by review + drop.
   */
  function _advance() {
    _active_card_id.value = _nextUnreviewedId()

    if (!active_card.value) {
      _finishSession()
      return
    }

    current_card_side.value = active_starting_side.value
  }

  /**
   * The last card is reviewed: show the summary, but if saves are still in
   * flight hold it briefly so a just-confirmed review isn't mislabelled as
   * failed. With nothing pending this is synchronous — the common case, and the
   * one the drop/stop paths always hit.
   */
  function _finishSession() {
    _ending.value = true

    if (!ledger.hasInFlight()) {
      _enterSummary()
      return
    }

    _holdForPendingSaves()
  }

  /**
   * Wait up to `SUMMARY_HOLD_MS` for in-flight saves to settle, then open the
   * summary. Anything still pending at the deadline is force-failed so a stalled
   * network can't hold the summary open (no spinner is shown during the wait).
   */
  async function _holdForPendingSaves() {
    await ledger.settle(SUMMARY_HOLD_MS)

    ledger.failPending()

    _enterSummary()
    onChange()
  }

  function _enterSummary() {
    _ending.value = false
    state.value = 'summary'
    onEnded()
  }

  function stop() {
    if (state.value !== 'studying' || _ending.value) return

    _finishSession()
    onChange()
  }

  /**
   * Remove a card from the session entirely — used when it's deleted or moved
   * out of its deck mid-session. When it was the active card, advances.
   */
  function dropCard(card_id: number) {
    const was_active = active_card.value?.id === card_id

    _raw_cards.value = _raw_cards.value.filter((c) => c.id !== card_id)
    _cards_in_deck.value = _cards_in_deck.value.filter((c) => c.id !== card_id)

    if (was_active && !_ending.value) _advance()
    onChange()
  }

  /**
   * Patches a card's fields in the local session queue (and active_card, if it's
   * showing). The session keeps its own copy separate from the deck-list query
   * cache, so a mid-session edit needs its own patch path.
   */
  function updateCard(card_id: number, values: Partial<Card>) {
    _cards_in_deck.value = _cards_in_deck.value.map((c) =>
      c.id === card_id ? { ...c, ...values } : c
    )
  }

  function reviewCard(grade?: Grade) {
    if (_ending.value || !active_card.value) return

    const card = active_card.value

    if (grade === undefined) {
      card.state = 'saved'
      _advance()
      onChange()
      return
    }

    const review = card.review ?? (createEmptyCard(new Date()) as Review)
    const item = schedulerFor(card.deck_id).next(review, new Date(), grade)

    if (card.id) {
      _recordResult({
        card_id: card.id,
        deck_id: card.deck_id,
        is_new: (review.reps ?? 0) === 0,
        before_interval: review.scheduled_days ?? 0,
        after_interval: item.card.scheduled_days ?? 0,
        lapses: item.card.lapses ?? 0,
        passed: grade !== Rating.Again,
        rating: grade
      })
    }

    // Advances instantly as `pending` — durable only once the background save confirms.
    card.review = item.card
    card.state = 'pending'

    let save_promise: Promise<void> | undefined
    if (card.id && card.deck_id !== undefined) {
      save_promise = ledger.persist(card.id, {
        card_id: card.id,
        deck_id: card.deck_id,
        card: item.card,
        log: item.log,
        session_id: sessionId()
      })
    }

    _advance()
    onChange()

    return save_promise
  }

  /**
   * Upserts a card's review result by card_id, so re-rating a card that was
   * re-served on resume replaces its entry instead of adding a duplicate.
   */
  function _recordResult(result: CardReviewResult) {
    const rest = results.value.filter((r) => r.card_id !== result.card_id)
    results.value = [...rest, result]
  }

  function _nextUnreviewedId(): number | null {
    const next = cards.value.find((c) => c.state === 'unreviewed')

    return next?.id ?? null
  }

  function _setupCard(card: Card): StudyCard {
    const review = card.review ?? (createEmptyCard(new Date()) as Review)
    return { ...card, review, state: 'unreviewed' }
  }

  return {
    state: readonly(state),
    is_ending: readonly(_ending),
    current_card_side,
    display_side,
    active_card,
    active_card_preview,
    results,
    durableResults: ledger.durableResults,
    cards,
    reviewed_count,
    current_index,
    is_starting_side,
    next_card,
    is_cover,
    setCards,
    restoreCards,
    startSession,
    startingSideForCard,
    flipCurrentCard,
    stop,
    reviewCard,
    dropCard,
    updateCard
  }
}
