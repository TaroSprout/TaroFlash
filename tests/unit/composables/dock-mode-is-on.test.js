import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { effectScope } from 'vue'

vi.mock('@/composables/shortcuts', () => ({
  useShortcuts: () => ({ register: vi.fn() })
}))
vi.mock('@/components/dock/declarations', () => ({ useDockDeclaration: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn() }))

import { isDockModeOn, useDockMode } from '@/composables/dock-mode'

const modes = {
  a: { keys: () => ({}), sfx: 'ui.toggle-on', esc_leaves: true },
  b: { keys: () => ({}), sfx: 'ui.toggle-on', esc_leaves: true }
}

const scopes = []

function host() {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useDockMode(modes, () => 'ui.toggle-off'))
}

afterEach(() => {
  while (scopes.length > 0) scopes.pop().stop()
})

describe('isDockModeOn', () => {
  test('is off while no dock mode is entered', () => {
    host()

    expect(isDockModeOn()).toBe(false)
  })

  test('is on once a dock mode is entered', () => {
    const dock = host()

    dock.enter('a')

    expect(isDockModeOn()).toBe(true)
  })

  test('switching between modes of one host keeps it on', () => {
    const dock = host()
    dock.enter('a')

    dock.enter('b')

    expect(isDockModeOn()).toBe(true)
  })

  test('is off again after leaving', () => {
    const dock = host()
    dock.enter('a')

    dock.leave()

    expect(isDockModeOn()).toBe(false)
  })

  test('stays on while any of several hosts is in a mode', () => {
    const first = host()
    const second = host()
    first.enter('a')
    second.enter('a')

    first.leave()
    expect(isDockModeOn()).toBe(true)

    second.leave()
    expect(isDockModeOn()).toBe(false)
  })

  test('is off after the owning scope is disposed while in a mode', () => {
    const scope = effectScope()
    const dock = scope.run(() => useDockMode(modes, () => 'ui.toggle-off'))
    dock.enter('a')

    scope.stop()

    expect(isDockModeOn()).toBe(false)
  })
})
