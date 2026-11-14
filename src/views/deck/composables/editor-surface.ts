import { computed, inject } from 'vue'
import { useLayoutContext } from '@/layout-context/context'
import { cardEditorKey, type CardListController } from './list-controller'
import { deckViewShellKey, type DeckViewShell } from './view-shell'
import {
  mobileCardEditorKey,
  type MobileCardEditor
} from '@/views/deck/mobile-editor/use-mobile-card-editor'

export type EditorSurface = ReturnType<typeof useEditorSurface>

/**
 * Single source of truth for *which* card-editing surface the deck view uses
 * at the current viewport — the mobile dock editor below `md`, the desktop
 * mode-stack at md+. Every entry point routes through here.
 */
type EditorSurfaceSources = {
  editor?: CardListController | null
  shell?: DeckViewShell | null
  mobile_editor?: MobileCardEditor | null
}

export function useEditorSurface(sources: EditorSurfaceSources = {}) {
  const editor = sources.editor ?? inject(cardEditorKey, null)
  const shell = sources.shell ?? inject(deckViewShellKey, null)
  const mobile_editor = sources.mobile_editor ?? inject(mobileCardEditorKey, null)

  const { answer } = useLayoutContext()

  const is_mobile = computed(() => answer.value?.layout_mode === 'bottom-dock')

  /** Stage a fresh card and open it on the surface that fits the viewport. */
  function openNewCard() {
    if (is_mobile.value) mobile_editor?.openNewCard()
    else editor?.newCard()
  }

  /** Enter editing: the dock editor below md, desktop edit mode at md+. */
  function startEditing() {
    if (is_mobile.value) mobile_editor?.open_at()
    else shell?.toggleMode('edit')
  }

  /**
   * Open an existing card. Below md this routes to the dock editor and returns
   * `true`; at md+ it returns `false` so the caller keeps its in-place behaviour
   * (e.g. flip the card).
   */
  function openCard(client_id: string): boolean {
    if (!is_mobile.value) return false

    mobile_editor?.open_at(client_id)
    return true
  }

  return { is_mobile, openNewCard, startEditing, openCard }
}
