import { onUnmounted, watchEffect } from 'vue'
import type { CloseReason, Layer } from '@/stores/overlay-stack'
import { useOverlayStore } from '@/stores/overlay-stack'
import { useScrollLock } from '@/composables/ui/scroll-lock'
import { useShortcuts } from '@/composables/shortcuts'

/**
 * Locks page scroll and registers an esc-to-close shortcut for as long as the
 * overlay stack has anything open. Backs `overlay/host.vue`.
 *
 * @param requestClose - the host's close pipeline; esc routes the current top
 *   entry through it (interceptor veto included).
 * @param getScrollRoot - lazily resolves the topmost surface root, whose own
 *   scrolling stays live while the rest of the page is locked. Read per-event,
 *   so it may resolve after the lock is first armed.
 */
export function useOverlayGuards(
  requestClose: (layer: Layer, reason: CloseReason) => void,
  getScrollRoot: () => HTMLElement | undefined
) {
  const store = useOverlayStore()
  const shortcuts = useShortcuts('overlay')
  const scroll_lock = useScrollLock(getScrollRoot)

  let esc_armed = false

  function closeTop() {
    const top = store.top
    if (top) requestClose(top, 'esc')
  }

  function armEsc() {
    if (esc_armed) return

    esc_armed = true
    shortcuts.register({ combo: 'esc', handler: closeTop })
  }

  function disarmEsc() {
    esc_armed = false
    shortcuts.clearScope()
  }

  onUnmounted(() => shortcuts.dispose())

  watchEffect(() => {
    if (store.top) armEsc()
    else disarmEsc()
  })

  watchEffect(() => {
    if (store.top_modal) scroll_lock.lock()
    else scroll_lock.unlock()
  })
}
