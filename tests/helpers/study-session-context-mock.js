import { vi } from 'vite-plus/test'
import { isRef, ref } from 'vue'

export const sessionDispatch = vi.fn()

let current = null

function asRefs(values) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, isRef(value) ? value : ref(value)])
  )
}

export function mockSessionContext({
  view = {},
  chrome = {},
  decks = {},
  handles = {},
  dispatch = sessionDispatch
} = {}) {
  current = { view: asRefs(view), chrome: asRefs(chrome), decks, handles, dispatch }
  return current
}

export function useStudySessionContext() {
  return current
}

export function intent(value) {
  return { type: 'intent', intent: value }
}
