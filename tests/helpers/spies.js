import { ref } from 'vue'
import { vi } from 'vite-plus/test'

export function spies(...names) {
  return Object.fromEntries(names.map((name) => [name, vi.fn()]))
}

export function stateWithSpies(state, ...names) {
  const refs = Object.fromEntries(Object.entries(state).map(([key, value]) => [key, ref(value)]))
  return { ...refs, ...spies(...names) }
}

export function fakeModes(mode) {
  return stateWithSpies({ mode }, 'enter', 'leave', 'leaveSilently')
}
