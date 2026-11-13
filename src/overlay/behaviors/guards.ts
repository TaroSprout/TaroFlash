import { onUnmounted, watchEffect } from 'vue'
import { useScrollLock } from '@/composables/ui/scroll-lock'
import { useShortcuts } from '@/composables/shortcuts'
import { useOverlayStore } from '../stack'

export function useOverlayGuards() {
  const store = useOverlayStore()
  const shortcuts = useShortcuts('overlay')
  const scroll_lock = useScrollLock(() => store.top_modal?.surface)

  let esc_armed = false

  function closeTop() {
    store.top?.requestClose('esc')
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
