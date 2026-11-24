import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import type { DockPopover } from '@type/dock'
import { emitSfx } from '@/sfx/bus'
import { sessionEvents } from '@/stores/session'

type TaroPhoneBinding = {
  popover: DockPopover
}

export const useTaroPhoneStore = defineStore('taro-phone', () => {
  const binding = shallowRef<TaroPhoneBinding | null>(null)

  let quiet = false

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

  function openApp() {
    quietly(close)
  }

  function reset() {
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
