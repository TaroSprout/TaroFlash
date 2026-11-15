import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { computed, ref, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBulkInsertCardsInDeckMutation } from '@/api/cards'
import { useOverlay } from '@/overlay'
import { useNoticeStore } from '@/stores/notice-store'
import SkippedLinesDialog from '@/views/deck/card-import/skipped-lines-dialog.vue'
import { emitSfx } from '@/sfx/bus'
import {
  parseCardImport,
  parseCardText,
  isImportableCardFile,
  type CardImportRefusal,
  type CardImportRow,
  type SkippedImportLine
} from '@/utils/card/csv'
import type { SourceFoldInput } from '@/views/deck/card-import/source-fold'
import type { CardListController } from './list-controller'
import type { DeckModes } from './deck-mode'

export type CardImport = ReturnType<typeof useCardImport>

/** Where the member is typing or dropping the cards in from. */
export type CardImportSource = 'file' | 'text'

/** How the not-yet-saved cards are laid out on a wide screen. */
export type CardImportLayout = 'grid' | 'list'

/** What one source parsed to, held per source so switching between them keeps both. */
export type SourceRefusal = CardImportRefusal | 'no-cards'

type SourceResult = {
  cards: CardImportRow[]
  skipped: SkippedImportLine[]
  refusal: SourceRefusal | null
}

function emptyResult(): SourceResult {
  return { cards: [], skipped: [], refusal: null }
}

export const cardImportKey = Symbol('cardImport') as InjectionKey<CardImport>

type Options = {
  editor: Pick<CardListController, 'deck_id' | 'guardAddCards' | 'handleLimitError'>
  modes: Pick<DeckModes, 'mode' | 'leave'>
}

/**
 * The cards a member has loaded but not yet added to the deck, and everything
 * the import surfaces do to them.
 *
 * Nothing here touches the deck until `commit` runs, so leaving the import
 * throws the draft away rather than saving half of it.
 */
export function useCardImport({ editor, modes }: Options) {
  const { t } = useI18n()
  const notice = useNoticeStore()
  const { open } = useOverlay()
  const bulk_insert = useBulkInsertCardsInDeckMutation()

  const source = ref<CardImportSource>('file')
  const layout = ref<CardImportLayout>('grid')
  const file_name = ref<string | null>(null)
  const pasted_text = ref('')
  const results = ref<Record<CardImportSource, SourceResult>>({
    file: emptyResult(),
    text: emptyResult()
  })
  const importing = ref(false)

  const cards = computed(() => results.value[source.value].cards)
  const skipped = computed(() => results.value[source.value].skipped)
  const refusal = computed(() => results.value[source.value].refusal)

  const has_cards = computed(() => cards.value.length > 0)
  const refusal_message = computed(() =>
    refusal.value ? t(`deck-view.card-import.source-popover.refusal.${refusal.value}-error`) : null
  )

  /** Throw away what the member is looking at now, leaving the other source as they left it. */
  function clear() {
    if (source.value === 'file') file_name.value = null
    else pasted_text.value = ''

    results.value[source.value] = emptyResult()
  }

  function applyResult(
    target: CardImportSource,
    result: ReturnType<typeof parseCardText> | { ok: false; refusal: SourceRefusal }
  ) {
    if (!result.ok) {
      results.value[target] = { ...emptyResult(), refusal: result.refusal }
      emitSfx('ui.rejected')
      return
    }

    results.value[target] = { cards: result.cards, skipped: result.skipped, refusal: null }
  }

  /** Read a picked or dropped file into the preview. A file we can't read leaves the draft untouched. */
  async function loadFile(file: File): Promise<SourceFoldInput> {
    if (!isImportableCardFile(file)) {
      file_name.value = null
      applyResult('file', { ok: false, refusal: 'invalid-type' })
      return { ok: false, card_count: 0 }
    }

    const buffer = await file.arrayBuffer()
    const result = parseCardImport(buffer)

    if (result.ok && result.cards.length === 0) {
      file_name.value = null
      applyResult('file', { ok: false, refusal: 'no-cards' })
      return { ok: false, card_count: 0 }
    }

    file_name.value = result.ok ? file.name : null
    applyResult('file', result)

    // Only the file lands with a chime — pasted text re-parses on every keystroke.
    if (result.ok) emitSfx('file.accepted')

    return { ok: result.ok, card_count: result.ok ? result.cards.length : 0 }
  }

  /** Re-read the pasted box; every keystroke re-previews what it holds. */
  function loadText(text: string) {
    pasted_text.value = text

    if (text.trim() === '') {
      results.value.text = emptyResult()
      return
    }

    applyResult('text', parseCardText(text))
  }

  function setSource(next: CardImportSource) {
    source.value = next
  }

  function setLayout(next: CardImportLayout) {
    layout.value = next
  }

  // Silent when there is nothing to dismiss — a drag entering the zone clears the
  // last refusal, and that fires over and over as the file crosses the zone's children.
  function dismissRefusal() {
    if (!refusal.value) return

    emitSfx('ui.press')
    results.value[source.value].refusal = null
  }

  /** Show the lines the file held that couldn't become cards. Read-only — it changes nothing. */
  function openSkippedLines() {
    const placement = dialogCardPlacement('sm')

    open(SkippedLinesDialog, {
      props: { lines: skipped.value },
      placement
    })
  }

  function discardDraft() {
    file_name.value = null
    pasted_text.value = ''
    results.value = { file: emptyResult(), text: emptyResult() }
  }

  /** Leave the import; the dock mode's leave drops both sources' drafts. */
  function close() {
    modes.leave()
  }

  /** Leave without importing — the same exit, sounded as a refusal rather than a mode change. */
  function dismiss() {
    modes.leave('ui.rejected')
  }

  /**
   * Add the previewed cards to the end of the deck.
   *
   * A batch that would take the deck past its card limit is refused whole, so
   * a member never lands with part of their file imported.
   */
  async function commit() {
    if (!has_cards.value || importing.value) return
    if (!(await editor.guardAddCards(cards.value.length))) return

    const count = cards.value.length
    importing.value = true

    try {
      await bulk_insert.mutateAsync({ deck_id: editor.deck_id, cards: cards.value })
    } catch (error) {
      if (!editor.handleLimitError(error)) notice.error(t('deck-view.card-import.error'))
      return
    } finally {
      importing.value = false
    }

    notice.success(t('toast.success.cards-imported', { count }))

    if (modes.mode.value === 'import') close()
  }

  return {
    source,
    layout,
    file_name,
    pasted_text,
    cards,
    skipped,
    refusal,
    refusal_message,
    importing,
    has_cards,
    clear,
    loadFile,
    loadText,
    setSource,
    setLayout,
    dismissRefusal,
    openSkippedLines,
    discardDraft,
    close,
    dismiss,
    commit
  }
}
