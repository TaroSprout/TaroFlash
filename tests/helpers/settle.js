import { flushPromises } from '@vue/test-utils'

export function nextFrames() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

export async function settleMicrotasks(ticks = 4) {
  for (let tick = 0; tick < ticks; tick++) await Promise.resolve()
}

export async function settleFrames() {
  await nextFrames()
  await flushPromises()
}
