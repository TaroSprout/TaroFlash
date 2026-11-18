import { useI18n } from 'vue-i18n'
import { emitSfx } from '@/sfx/bus'
import { popDeckIn, popDeckOut } from '@/utils/animations/deck-grid'
import { useNoticeStore } from '@/stores/notice-store'
import { resolveDeleteArgs, resolveMoveArgs } from '@/utils/card-editor/selection-payload'
import type { CardSelection, CardMutations } from '@/composables/card'
import { useCardPrompts } from '@/composables/card-prompts'
import { useAllCardsInDeckQuery } from '@/api/cards'
import type { useDeckQuery } from '@/api/decks'
import { cardsToCsv, deckExportFilename } from '@/utils/card/csv'
import { shareFile } from '@/platform/share'
import type { VirtualCardList } from './virtual-list'
import type { DeckModes } from './deck-mode'

export type CardActions = ReturnType<typeof useCardActions>

type DeckQuery = ReturnType<typeof useDeckQuery>

type Args = {
  list: VirtualCardList
  selection: CardSelection
  mutations: CardMutations
  deck_query: Pick<DeckQuery, 'refetch' | 'data'>
  deck_id: number
  modes: Pick<DeckModes, 'mode' | 'enter' | 'leave' | 'leaveSilently'>
}

type ResolvedMove = NonNullable<ReturnType<typeof resolveMoveArgs>>

function buildMoveVars(resolved: ResolvedMove, target_deck_id: number) {
  if (!('card_ids' in resolved.args)) {
    return { target_deck_id, ...resolved.args, count: resolved.count }
  }

  const source_deck_ids = Array.from(
    new Set(resolved.preview_cards.map((c) => c.deck_id).filter((id) => id !== undefined))
  )

  return { target_deck_id, card_ids: resolved.args.card_ids, source_deck_ids }
}

type ExportArgs = Pick<Args, 'list' | 'selection' | 'deck_query' | 'deck_id'>

function useCardExport({ list, selection, deck_query, deck_id }: ExportArgs) {
  const { t } = useI18n()
  const notice = useNoticeStore()
  const all_cards_query = useAllCardsInDeckQuery(() => deck_id)

  /** Every card in the deck, in rank order — bypasses the grid's pagination. */
  async function resolveAllCards(): Promise<Card[] | null> {
    const result = await all_cards_query.refetch()
    return result.status === 'success' ? result.data : null
  }

  function notifyExportFailed() {
    const message = t('toast.error.cards-export-failed')
    notice.error(message)
  }

  /** Share `cards` as CSV and toast the count once shared. No-op on an empty result. */
  async function exportCards(cards: Card[], anchor: Element | null) {
    if (cards.length === 0) return

    const filename = deckExportFilename(deck_query.data.value?.title)
    const csv = cardsToCsv(cards)

    let outcome: Awaited<ReturnType<typeof shareFile>>

    try {
      outcome = await shareFile(filename, csv, 'text/csv', anchor)
    } catch {
      notifyExportFailed()
      return
    }

    if (outcome === 'shared') {
      notice.success(t('toast.success.cards-exported', { count: cards.length }))
    }
  }

  /** Exports the whole deck, whatever happens to be selected. */
  async function onExportCards(anchor: Element | null) {
    const cards = await resolveAllCards()

    if (!cards) return notifyExportFailed()

    await exportCards(cards, anchor)
  }

  /**
   * Exports the picked cards.
   *
   * Under "select all" the pick is held as exclusions, so it covers cards the
   * grid never loaded — that case reads the deck in full before filtering.
   */
  async function onExportSelection(anchor: Element | null) {
    if (!selection.select_all_mode.value) {
      const picked = selection.filterSelected(list.persisted_cards.value)

      await exportCards(picked, anchor)
      return
    }

    const all = await resolveAllCards()

    if (!all) return notifyExportFailed()

    const picked = all.filter((card) => card.id !== undefined && selection.isCardSelected(card.id))

    await exportCards(picked, anchor)
  }

  return { onExportCards, onExportSelection }
}

/**
 * Intent handlers for the deck-editor: confirm + delete, open + move, enter
 * selection, exit mode. Composes modal / alert / sfx around the underlying
 * mutations so the controller doesn't carry that UI baggage.
 */
export function useCardActions({ list, selection, mutations, deck_query, deck_id, modes }: Args) {
  const { t } = useI18n()
  const notice = useNoticeStore()
  const { confirmDelete, openMoveModal } = useCardPrompts()
  const { onExportCards, onExportSelection } = useCardExport({
    list,
    selection,
    deck_query,
    deck_id
  })

  /**
   * The promoted placeholders a deck-wide write clears: everything created
   * this session that the write wasn't told to leave alone.
   */
  function promotedTempIdsExcept(except_ids: number[]): number[] {
    const kept = new Set(except_ids)

    return list.temp_entries.value
      .map((entry) => entry.real_id)
      .filter((id): id is number => id !== null && !kept.has(id))
  }

  function dropSelection() {
    if (modes.mode.value === 'select') modes.leaveSilently()
    else selection.exitSelection()
  }

  /** Cleanup applied after any successful delete: drop selection, refetch. */
  async function afterDelete() {
    dropSelection()
    await deck_query.refetch()
  }

  /** Cleanup applied after any successful move: drop selection, refetch source deck. */
  async function afterMove() {
    dropSelection()
    await deck_query.refetch()
  }

  /**
   * Confirm + delete a set of cards. Source of the set:
   *
   * - select-all mode             → deck-wide via `{ except_ids }`.
   * - `additional_card_id` given  → that card plus the current selection.
   * - neither                     → the current selection only.
   *
   * No-op when there's nothing to delete or the user dismisses the alert.
   */
  async function onDeleteCards(additional_card_id?: number) {
    const resolved = resolveDeleteArgs(selection, list, additional_card_id)

    if (!resolved) return
    if (!(await confirmDelete(resolved.count))) return

    // The cards' own placeholders go with them, in the same beat as the
    // mutation's optimistic cache write — a card created this session has a
    // placeholder standing in for it that no refetch can drop.
    const retired =
      'cards' in resolved.args ? list.retireTemps(resolved.args.cards.map((card) => card.id)) : []

    try {
      await mutations.deleteCards(resolved.args)
    } catch {
      list.restoreTemps(retired)
      notice.error(t('toast.error.delete-cards-failed'))
      return
    }

    // Un-optimistic on purpose: placeholders only go once the server has taken the cards.
    if ('except_ids' in resolved.args) {
      list.retireTemps(promotedTempIdsExcept(resolved.args.except_ids))
    }

    await afterDelete()
  }

  /**
   * Delete one card with no confirmation — the grid's reorder-mode corner
   * button. Reorder is already a destructive editing mode, so it skips
   * `confirmDelete` and fires the delete cue directly instead of riding the
   * confirm alert's `confirmAudio`. Shrinks `card_el` — the positioned grid
   * cell — away before the mutation fires, the same pop the dashboard's deck
   * grid uses, so the card visibly leaves and the survivors slide into the gap
   * it opens rather than jumping across it. No-op when the card isn't found.
   */
  async function onDeleteCardImmediate(card_id: number, card_el: HTMLElement) {
    const card = list.findCard(card_id)

    if (!card) return

    const { review: _review, ...without_review } = card
    const retired = list.retireTemps([card_id])

    emitSfx('card.delete')
    await new Promise<void>((resolve) => popDeckOut(card_el, resolve))

    try {
      await mutations.deleteCards({ cards: [without_review as Card] })
    } catch {
      list.restoreTemps(retired)
      popDeckIn(card_el, () => {})
      notice.error(t('toast.error.delete-cards-failed'))
      return
    }

    await afterDelete()
  }

  /**
   * Toggle selection for `id` (when given) and enter selection mode. Used by
   * both the row checkbox click and the "select" item-options action — the
   * latter passes no id to enter selection mode without altering anything.
   */
  function onSelectCard(id?: number) {
    if (modes.mode.value === 'select') emitSfx('ui.select')
    else modes.enter('select')

    if (id !== undefined) selection.toggleSelectCard(id)
  }

  /**
   * Open the move-cards modal for the current selection plus an optional
   * additional card. On confirm, runs the move mutation against the chosen
   * destination deck. Select-all mode routes through the deck-wide BE path
   * so cards on unloaded pages still move.
   */
  async function onMoveCards(additional_card_id?: number) {
    const resolved = resolveMoveArgs(selection, list, deck_id, additional_card_id)

    if (!resolved) return

    async function move(target_deck_id: number) {
      const vars = buildMoveVars(resolved!, target_deck_id)

      await mutations.moveCards(vars)
    }

    const target = await openMoveModal(resolved.preview_cards, resolved.count, deck_id, move)

    if (!target) return

    // The source deck's refetch can't remove a row the persisted list never carried.
    list.retireTemps(
      'card_ids' in resolved.args
        ? resolved.args.card_ids
        : promotedTempIdsExcept(resolved.args.except_ids)
    )

    await afterMove()
  }

  /** Leave bulk select. */
  function onCancelSelection() {
    modes.leave()
  }

  return {
    onDeleteCards,
    onDeleteCardImmediate,
    onSelectCard,
    onMoveCards,
    onCancelSelection,
    onExportCards,
    onExportSelection
  }
}
