import { flushPromises } from '@vue/test-utils'

export function nextFrames() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

export async function settleFrames() {
  await nextFrames()
  await flushPromises()
}
