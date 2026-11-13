import { computed, ref, watch, type InjectionKey } from 'vue'
import { useLocalRef } from '@/composables/storage/local-ref'
import { useMatchMedia } from '@/composables/ui/media-query'
import { emitSfx } from '@/sfx/bus'
import type { SfxRole } from '@/sfx/roles'
import type { DeckModes } from './deck-mode'

export type DeckViewMode = 'view' | 'edit' | 'import'

export type DeckViewShell = ReturnType<typeof useDeckViewShell>

/** Card render size for the deck grid — Small / Base / Full in the toolbar. */
export type CardGridSize = 'base' | 'md' | 'xl'

/** How the base grid orders cards. `default` is the deck's own rank order. */
export type CardSortKey = 'default' | 'difficulty'

export const deckViewShellKey = Symbol('deckViewShell') as InjectionKey<DeckViewShell>

/**
 * UI shell of the deck view: which mode (pane) is active and how the grid
 * renders. Free of card-data concerns so panes that only switch modes don't
 * depend on the whole card-list controller.
 *
 * `setMode` / `toggleMode` / `exitMode` are the single seam every mode change
 * funnels through. The pane/chrome each mode maps to lives in `deck/modes.ts`.
 */
export function useDeckViewShell(modes: DeckModes) {
  const mode = computed<DeckViewMode>(() =>
    modes.mode.value === 'edit' || modes.mode.value === 'import' ? modes.mode.value : 'view'
  )

  // First-time default only — `useLocalRef` ignores it once a choice is stored.
  const is_mobile = useMatchMedia('w<md').value
  const grid_size = useLocalRef<CardGridSize>('deck-grid-size', is_mobile ? 'base' : 'md')
  const grid_face = useLocalRef<Exclude<CardSide, 'cover'>>('deck-grid-face', 'front')
  const sort_by = ref<CardSortKey>('default')

  const is_rearranging = computed(() => modes.mode.value === 'reorder')

  // Shared so the same trigger/panel pairing works as a desktop popover
  // (mode-toolbar) or a full mobile-dock swap (mobile-footer).
  const is_page_settings_open = ref(false)

  // Resolvers waiting on the in-flight mode transition; drained by
  // `notifyModeSettled` when the mode-stack reports an entering pane settled.
  const settle_waiters = new Set<() => void>()

  const is_view = computed(() => mode.value === 'view')

  function setMode(new_mode: DeckViewMode, chime?: SfxRole): Promise<void> {
    if (mode.value === new_mode) return Promise.resolve()

    const settled = new Promise<void>((resolve) => settle_waiters.add(resolve))

    if (new_mode === 'view') modes.leave(chime)
    else modes.enter(new_mode, chime)

    return settled
  }

  function notifyModeSettled() {
    const waiters = [...settle_waiters]
    settle_waiters.clear()
    waiters.forEach((resolve) => resolve())
  }

  /** Enter `target`, or fall back to the base view when it's already active. */
  function toggleMode(target: DeckViewMode) {
    return setMode(mode.value === target ? 'view' : target)
  }

  /** Leave the current mode back to the base view. */
  function exitMode(chime?: SfxRole) {
    return setMode('view', chime)
  }

  /** Set the card render size for the deck grid (Small / Base / Full). */
  function setGridSize(size: CardGridSize) {
    grid_size.value = size
  }

  /** Set which face the deck grid renders by default (front / back). */
  function setGridFace(face: Exclude<CardSide, 'cover'>) {
    grid_face.value = face
  }

  /**
   * Set how the base grid orders cards. A non-default sort reorders the whole
   * deck, which can't coexist with drag-to-reorder, so it drops rearrange mode.
   */
  function setSortBy(key: CardSortKey) {
    if (sort_by.value === key) return

    sort_by.value = key
    if (key !== 'default' && is_rearranging.value) modes.leave()
  }

  /** Flip drag-to-reorder on the base grid. */
  function toggleRearrange() {
    if (is_rearranging.value) modes.leave()
    else modes.enter('reorder')
  }

  function openPageSettings() {
    emitSfx('ui.press')
    is_page_settings_open.value = true
  }

  function closePageSettings() {
    emitSfx('ui.press')
    is_page_settings_open.value = false
  }

  watch(
    () => modes.mode.value,
    (next) => {
      if (next === 'edit' || next === 'reorder') sort_by.value = 'default'
    },
    { flush: 'sync' }
  )

  return {
    mode,
    is_view,
    grid_size,
    grid_face,
    sort_by,
    is_rearranging,
    is_page_settings_open,
    setMode,
    notifyModeSettled,
    toggleMode,
    exitMode,
    setGridSize,
    setGridFace,
    setSortBy,
    toggleRearrange,
    openPageSettings,
    closePageSettings
  }
}
