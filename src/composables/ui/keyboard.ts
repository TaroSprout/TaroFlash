import { onScopeDispose, ref } from 'vue'
import { onKeyboard } from '@/platform/keyboard'

const is_open = ref(false)
let consumers = 0
let stop: (() => void) | undefined

/** Tracks whether the on-screen keyboard is likely open. */
export function useKeyboardOpen() {
  if (consumers++ === 0) {
    stop = onKeyboard((open) => {
      is_open.value = open
    })
  }

  onScopeDispose(() => {
    if (--consumers > 0) return

    stop?.()
  })

  return { is_open }
}
