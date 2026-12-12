import { shallowRef, type ShallowRef } from 'vue'

export type HandleSlot<H> = {
  current: Readonly<ShallowRef<H | null>>
  register: (handle: H) => void
  unregister: (handle: H) => void
}

export function useHandleSlot<H>(): HandleSlot<H> {
  const current = shallowRef<H | null>(null)

  function register(handle: H) {
    current.value = handle
  }

  function unregister(handle: H) {
    if (current.value === handle) current.value = null
  }

  return { current, register, unregister }
}
