import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import type { OpenOverlayResult } from '@/overlay'
import type { DockPopover } from '@type/dock'
import { emitSfx } from '@/sfx/bus'
import { sessionEvents } from '@/stores/session'

type TaroPhoneBinding = {
  popover: DockPopover
  is_desktop: () => boolean
}

export const useTaroPhoneStore = defineStore('taro-phone', () => {
  const binding = shallowRef<TaroPhoneBinding | null>(null)

  let quiet = false
  let pending_reopen = false

  const is_open = computed(() => binding.value?.popover.is_open.value ?? false)

  const removeResetHandler = sessionEvents.reset.on(reset)

  onScopeDispose(removeResetHandler)

  function bind(next: TaroPhoneBinding | null) {
    binding.value = next
  }

  function open() {
    binding.value?.popover.open()
  }

  function close() {
    binding.value?.popover.close()
  }

  function quietly(change: () => void) {
    quiet = true
    change()
    quiet = false
  }

  function reopenAfterApp() {
    if (!pending_reopen) return

    pending_reopen = false

    if (binding.value?.is_desktop()) quietly(open)
  }

  function openApp(result: OpenOverlayResult<unknown>) {
    pending_reopen = true
    quietly(close)

    void result.result.finally(reopenAfterApp)
  }

  function reset() {
    pending_reopen = false
    quietly(close)
  }

  function playToggle(now_open: boolean) {
    if (quiet) return

    emitSfx(now_open ? 'phone.open' : 'phone.close')
  }

  watch(is_open, playToggle, { flush: 'sync' })

  return {
    is_open,
    bind,
    open,
    close,
    openApp,
    reset
  }
})
