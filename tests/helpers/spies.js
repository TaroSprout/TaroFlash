import { ref } from 'vue'
import { vi } from 'vite-plus/test'

export function spies(...names) {
  return Object.fromEntries(names.map((name) => [name, vi.fn()]))
}

export function stateWithSpies(state, ...names) {
  const refs = Object.fromEntries(Object.entries(state).map(([key, value]) => [key, ref(value)]))
  return { ...refs, ...spies(...names) }
}

export function fakeOf(defaults, ...names) {
  return (overrides) => stateWithSpies({ ...defaults, ...overrides }, ...names)
}

const buildModes = fakeOf({}, 'enter', 'leave', 'leaveSilently')

export function fakeModes(mode) {
  return buildModes({ mode })
}

export function callsWith(mock, first_arg) {
  return mock.mock.calls.filter(([arg]) => arg === first_arg)
}
