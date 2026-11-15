import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef
} from 'vue'
import { useStagedTap } from '@/composables/ui/staged-tap'
import { cleanTerm, markTermInSentence, type SentenceWords } from '@/utils/transcript'
import {
  moveReaderCursor,
  hideReaderCursor,
  type CursorBox
} from '@/utils/animations/reader-cursor'
import { scrollLineIntoView } from '@/utils/animations/transcript-scroll'
import { useWordGesture } from './word-gesture'
import {
  lineBoxes,
  orderedRange,
  padBox,
  rangeText,
  unionRects,
  wordBaseEl,
  wordEl,
  type WordRange
} from './word-geometry'

export type { WordRange }

// The interaction pill answers the pointer, so it glides quickly.
const HOVER_DURATION = 0.12

// On mobile the term sheet rises over roughly the bottom half of the viewport, so a
// word committed past this fraction of the screen risks being buried by it. Such a
// word is eased up into view before the sheet covers it.
const SHEET_COVER_RATIO = 0.5

// Minimal shape of a virtualizer this engine needs — just enough to scroll an
// unmounted row/page into view before locating its word. Optional: a host whose
// words are already all mounted (a single visible page) has no need for one.
type WordVirtualizer = Ref<{
  scrollToIndex: (index: number, options?: { align?: 'start' | 'center' | 'end' | 'auto' }) => void
}>

export type WordSelectionOptions = {
  content: Readonly<ShallowRef<HTMLElement | null>>
  active_word: MaybeRefOrGetter<number>
  paragraphs: MaybeRefOrGetter<SentenceWords[]>
  onSelect: (selection: TermSelection) => void
  onDismiss: () => void
  popover_open: MaybeRefOrGetter<boolean>
  matchRangeAt?: (index: number) => WordRange | null
  virtualizer?: WordVirtualizer
  rowIndexOfWord?: (word_index: number) => number
  // Called whenever a manual gesture (a touch that turned out to be a scroll,
  // an aborted touch) took over from a pending selection — a host tracking its
  // own auto-follow-scroll uses this to let go, the same way a wheel event does.
  onManualScroll?: () => void
}

/**
 * The one word-painting and selection engine every reader layout shares:
 * marks the playing word as audio advances, and turns a tap, a drag, or a
 * held-then-dragged touch into a committed word range, raising its
 * translation. Painting (`data-playing` for the playhead, `data-active` for
 * the selection) is imperative — one attribute toggle per changed word — so
 * Vue never re-renders the host's (possibly thousands of) word elements on a
 * playhead tick or a selection change.
 *
 * The pointer-driven **interaction** pill doubles as the hover indicator, the
 * drag-to-select highlight, and the standing selection while its popover is
 * open. With a mouse, press a word and the pill anchors there; drag and it
 * stretches word by word to cover the range; release commits the term (a
 * plain click is a zero-width range, so it selects one word). A touch instead
 * claims nothing on the way down — the host scrolls freely under the finger —
 * and selects the word on release, but only if the finger stayed put; a touch
 * that drifts past `TAP_SLOP` is a scroll/page-turn and commits nothing.
 * Holding a word still for `LONG_PRESS_MS` arms range-select instead: the
 * host stops scrolling (a non-passive `touchmove` listener on `content`
 * swallows it), the drag extends the range word by word, and release commits
 * it. The committed range stays lit while its popover is open; on touch it
 * persists after the popover closes, so re-tapping inside it reopens the same
 * selection, tapping another word replaces it, and tapping empty space clears
 * it.
 *
 * "Which word" is JS state; the DOM is read only to measure "where is word N",
 * located by its stable `data-word-index`. Pills live inside `content` and are
 * positioned in its coordinate space, so they scroll/page with it for free.
 *
 * Tapping any word inside a saved-card phrase (`matchRangeAt`) selects the
 * whole matched phrase; a drag (or long-press range select) still commits
 * exactly what was swept. A committed range covering only punctuation is
 * dropped — the popover never opens on nothing.
 *
 * @param options.content - the words host; word lookups and pill positioning scope to it.
 * @param options.active_word - index of the word the audio is on, or -1 for none.
 * @param options.paragraphs - shaped paragraphs, for a committed term's sentence context.
 * @param options.onSelect - called on commit with the selection's term + rect + range.
 * @param options.popover_open - the selection holds while true, clears when it goes false.
 * @param options.onDismiss - called when a tap on empty space clears the selection.
 * @param options.matchRangeAt - resolves the card-match range covering a word, or null.
 * @param options.virtualizer - a window/word virtualizer, used to bring an
 *   unmounted active word's row into the DOM. Omit when every word is already
 *   mounted (e.g. a single visible page).
 * @param options.rowIndexOfWord - resolves a word index to its virtualizer row index.
 * @example
 * const { onPointerDown, onPointerMove, onPointerUp, onPointerLeave, onPointerCancel } =
 *   useWordSelection({ content, active_word, paragraphs, onSelect, popover_open, onDismiss })
 */
export function useWordSelection(options: WordSelectionOptions) {
  const {
    content,
    active_word,
    paragraphs,
    onSelect,
    onDismiss,
    popover_open,
    matchRangeAt = () => null,
    virtualizer,
    rowIndexOfWord,
    onManualScroll
  } = options

  // One pill element per visual line of the active selection. The template
  // renders this many pill divs and hands their refs back via setHoverEl.
  const hover_lines = ref<CursorBox[]>([])
  const hover_el_pool = new Map<number, HTMLElement>()

  /** Called by the template's `:ref` callback for each rendered pill. */
  function setHoverEl(el: HTMLElement | null, i: number) {
    if (el) hover_el_pool.set(i, el)
    else hover_el_pool.delete(i)
  }

  // Pops the interaction pill on every commit: the yoyo scale/rotate bumps the pill
  // and `tap_active` drives its `data-playing`, which the texture overlay turns into
  // a quick sliding bgx sweep for the same window.
  const { playing: tap_active, tap: _tapHighlight } = useStagedTap({
    animate: 'pop',
    yoyo: true,
    activeOn: 'always',
    duration: 0.1
  })
  const playHighlightTap = _tapHighlight()

  let resize_observer: ResizeObserver | null = null

  const gesture = useWordGesture({
    content,
    matchRangeAt,
    commitRange,
    onDismiss,
    onManualScroll
  })
  const { focus_index, anchor_index, committed, touch_point } = gesture
  const { onPointerDown, onPointerMove, onPointerUp, onPointerLeave, onPointerCancel } = gesture

  // The word element currently flagged as playing. The active-word cue is painted
  // imperatively — one attribute toggle on the outgoing and incoming word — rather
  // than having all (thousands of) word elements subscribe to `active_word` and
  // re-render together on every playhead tick.
  let active_el: HTMLElement | null = null

  // The current selection range painted onto word elements. Managed imperatively
  // like `active_el` so Vue never re-renders word elements when the range
  // changes — painting `data-active` via setAttribute avoids scheduling re-renders
  // for every word in the transcript (can be hundreds) on each tap.
  let painted_range: WordRange | null = null

  onMounted(() => {
    paintActiveWord()
    resize_observer = new ResizeObserver(positionInteraction)
    if (content.value) resize_observer.observe(content.value)
  })

  onBeforeUnmount(() => {
    resize_observer?.disconnect()
  })

  // The active word is audio-driven and can legitimately sit outside the
  // currently mounted range (after a seek, a scrub, or a resumed lesson). Every
  // other word lookup in this file targets a word the member is currently
  // touching on screen, so it's already mounted and doesn't need this.
  async function ensureWordMounted(index: number): Promise<HTMLElement | null> {
    const existing = wordEl(content.value, index)

    if (existing) return existing
    if (!virtualizer || !rowIndexOfWord) return null

    const row_index = rowIndexOfWord(index)
    virtualizer.value.scrollToIndex(row_index, { align: 'center' })
    await nextTick()
    return wordEl(content.value, index)
  }

  // Move the `data-playing` flag from the previous active word to the current one
  // (CSS keys the blue tint + scale off it). A no-op when neither moved.
  async function paintActiveWord() {
    const next = await ensureWordMounted(toValue(active_word))

    if (next === active_el) return

    active_el?.removeAttribute('data-playing')
    next?.setAttribute('data-playing', 'true')
    active_el = next
  }

  // Apply data-active to the words in `range`, clearing the previous range first.
  // Same imperative strategy as paintActiveWord — no Vue reactivity involved.
  function paintWords(range: WordRange | null) {
    if (painted_range) {
      for (let i = painted_range.lo; i <= painted_range.hi; i++) {
        wordEl(content.value, i)?.removeAttribute('data-active')
      }
    }
    painted_range = range
    if (range) {
      for (let i = range.lo; i <= range.hi; i++) {
        wordEl(content.value, i)?.setAttribute('data-active', 'true')
      }
    }
  }

  // Priority: drag > committed selection > hover. A single hovered word is one
  // line; a range or committed selection may span multiple.
  function interactionLines(): CursorBox[] {
    if (anchor_index.value !== null && focus_index.value !== null) {
      const range = orderedRange(anchor_index.value, focus_index.value)
      return rangeLines(range)
    }
    if (committed.value) return rangeLines(committed.value)
    if (focus_index.value !== null) {
      const el = wordBaseEl(content.value, focus_index.value)
      const rect = el?.getBoundingClientRect()
      const base = content.value?.getBoundingClientRect()
      return rect && base ? [padBox(base, rect)] : []
    }

    return []
  }

  function wordRects(range: WordRange): DOMRect[] {
    const rects: DOMRect[] = []

    for (let i = range.lo; i <= range.hi; i++) {
      const rect = wordBaseEl(content.value, i)?.getBoundingClientRect()
      if (rect) rects.push(rect)
    }

    return rects
  }

  function rangeLines(range: WordRange): CursorBox[] {
    const base = content.value?.getBoundingClientRect()

    if (!base) return []

    const rects = wordRects(range)
    return lineBoxes(base, rects)
  }

  function paragraphOf(word_index: number): SentenceWords | undefined {
    return toValue(paragraphs).find((p) => p.words.some((w) => w.index === word_index))
  }

  // Reconstruct a committed range into the shape `openTerm` expects: the term
  // (not the DOM text, which would fold in furigana), its sentence for
  // translator context, and the rect to anchor the popover against. Null for a
  // punctuation-only range, so the popover never opens on nothing.
  function buildSelection(range: WordRange): TermSelection | null {
    const rects = wordRects(range)
    const rect = unionRects(rects)

    if (!rect) return null

    const raw_text = rangeText(content.value, range)
    const term = cleanTerm(raw_text)

    if (!term) return null

    const paragraph = paragraphOf(range.lo)
    const raw_sentence = paragraph?.sentence || term
    const sentence = markTermInSentence(raw_sentence, paragraph?.words ?? [], range.lo, term)

    return { term, sentence, rect, word_index: range.lo, word_end_index: range.hi }
  }

  // Keep a just-committed word clear of the term sheet, on mobile where the
  // page scrolls and the sheet rises from the bottom, and only when the word
  // sits low enough to be covered; otherwise leave the view put.
  function revealCommitted(range: WordRange) {
    const el = wordEl(content.value, range.lo)

    if (!el) return
    if (el.getBoundingClientRect().bottom <= window.innerHeight * SHEET_COVER_RATIO) return

    scrollLineIntoView(el)
  }

  async function positionInteraction() {
    const lines = interactionLines()

    // Hide before Vue unmounts, or the fade has no element left to run on.
    hover_el_pool.forEach((el, i) => {
      if (i >= lines.length) hideReaderCursor(el)
    })

    hover_lines.value = lines

    if (lines.length === 0) return

    await nextTick()

    lines.forEach((box, i) => {
      const el = hover_el_pool.get(i)
      if (el) moveReaderCursor(el, box, { duration: HOVER_DURATION })
    })
  }

  // Light a word range as the standing selection and hand it to the host.
  function commitRange(range: WordRange) {
    const selection = buildSelection(range)

    if (!selection) return

    committed.value = range
    onSelect(selection)
    pulseHighlight()
    revealCommitted(range)
  }

  // Fire the tap animation on the pill by passing a minimal synthetic event
  // pointing at it — there's no real DOM click to forward here.
  function pulseHighlight() {
    const el = hover_el_pool.get(0)

    if (!el) return

    playHighlightTap({
      currentTarget: el,
      preventDefault() {},
      stopImmediatePropagation() {}
    } as unknown as MouseEvent)
  }

  // The live preview shown over an armed touch drag: the selected text, the
  // finger's x (the bubble tracks it horizontally), and the focus word's line rect
  // (so the bubble rides above that line, fixed vertically rather than bobbing with
  // the finger). Null whenever no touch selection is dragging, so the host renders
  // the bubble on touch only.
  const selection_preview = computed(() => {
    if (!touch_point.value || anchor_index.value === null || focus_index.value === null) return null

    const range = orderedRange(anchor_index.value, focus_index.value)
    const text = rangeText(content.value, range)

    if (!text) return null

    const rect = wordBaseEl(content.value, focus_index.value)?.getBoundingClientRect()

    if (!rect) return null

    return { text, x: touch_point.value.x, top: rect.top, bottom: rect.bottom }
  })

  // flush: 'post' so any layout settling lands before we measure the word rect.
  watch(() => toValue(active_word), paintActiveWord, { flush: 'post' })
  watch(
    [focus_index, anchor_index, committed],
    () => {
      const range =
        anchor_index.value !== null && focus_index.value !== null
          ? orderedRange(anchor_index.value, focus_index.value)
          : (committed.value ??
            (focus_index.value !== null ? { lo: focus_index.value, hi: focus_index.value } : null))
      paintWords(range)
      positionInteraction()
    },
    { flush: 'post' }
  )
  watch(
    () => toValue(popover_open),
    (open) => {
      if (!open) {
        committed.value = null
        paintWords(null)
      }
    }
  )

  return {
    hover_lines,
    setHoverEl,
    tap_active,
    selection_preview,
    paintActiveWord,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave,
    onPointerCancel
  }
}
