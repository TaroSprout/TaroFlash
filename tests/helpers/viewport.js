import { shallowRef } from 'vue'

export const WIDE = { width: 1400, height: 1000 }
export const PHONE = { width: 390, height: 1000 }

export const viewport = shallowRef(WIDE)

export function setViewport(next) {
  viewport.value = next
}

export function resetViewport() {
  viewport.value = WIDE
}
