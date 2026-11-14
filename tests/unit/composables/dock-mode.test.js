import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope } from 'vue'

const { emitSfxMock, registerMock, declarations } = vi.hoisted(() => ({
  emitSfxMock: vi.fn(),
  registerMock: vi.fn(),
  declarations: []
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: emitSfxMock }))
vi.mock('@/composables/shortcuts', () => ({
  useShortcuts: () => ({ register: registerMock })
}))
vi.mock('@/components/dock/declarations', () => ({
  useDockDeclaration: (declare) => declarations.push(declare)
}))

import { useDockMode } from '@/composables/dock-mode'

function makeModes() {
  return {
    a: {
      keys: vi.fn(({ leave }) => ({ back_key: true, leave_a: leave })),
      on_enter: vi.fn(),
      on_leave: vi.fn(),
      sfx: 'ui.select',
      esc_leaves: true
    },
    b: {
      keys: vi.fn(() => ({ back_key: false })),
      on_enter: vi.fn(),
      on_leave: vi.fn(),
      sfx: 'dialog.open',
      esc_leaves: false
    }
  }
}

const base_sfx = (from) => (from === 'a' ? 'ui.deselect' : 'dialog.close')

const scopes = []

function host(modes = makeModes()) {
  const scope = effectScope()
  scopes.push(scope)
  const dock = scope.run(() => useDockMode(modes, base_sfx))
  const shortcut = registerMock.mock.calls.at(-1)[0]
  const declare = declarations.at(-1)

  return { dock, modes, scope, shortcut, declare }
}

beforeEach(() => {
  emitSfxMock.mockClear()
  registerMock.mockClear()
  declarations.length = 0
})

afterEach(() => {
  while (scopes.length > 0) scopes.pop().stop()
})

describe('useDockMode — entering', () => {
  test('starts with no active mode', () => {
    const { dock } = host()

    expect(dock.mode.value).toBeUndefined()
  })

  test('enter sets the mode, runs on_enter, and plays the mode sound once', () => {
    const { dock, modes } = host()

    dock.enter('a')

    expect(dock.mode.value).toBe('a')
    expect(modes.a.on_enter).toHaveBeenCalledOnce()
    expect(emitSfxMock).toHaveBeenCalledTimes(1)
    expect(emitSfxMock).toHaveBeenCalledWith('ui.select')
  })

  test('a caller-supplied sound overrides the mode sound', () => {
    const { dock } = host()

    dock.enter('a', 'ui.rejected')

    expect(emitSfxMock).toHaveBeenCalledTimes(1)
    expect(emitSfxMock).toHaveBeenCalledWith('ui.rejected')
  })

  test('entering the active mode again does nothing', () => {
    const { dock, modes } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    dock.enter('a')

    expect(modes.a.on_enter).toHaveBeenCalledOnce()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('switching A to B leaves A, enters B, and plays exactly one sound', () => {
    const { dock, modes } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    dock.enter('b')

    expect(modes.a.on_leave).toHaveBeenCalledOnce()
    expect(modes.b.on_enter).toHaveBeenCalledOnce()
    expect(dock.mode.value).toBe('b')
    expect(emitSfxMock).toHaveBeenCalledTimes(1)
    expect(emitSfxMock).toHaveBeenCalledWith('dialog.open')
  })

  test('modes may omit on_enter and on_leave', () => {
    const { dock } = host({ a: { keys: () => ({}), sfx: 'ui.select', esc_leaves: true } })

    expect(() => {
      dock.enter('a')
      dock.leave()
    }).not.toThrow()
  })

  test('reads the mode table through a getter at enter time', () => {
    const modes = makeModes()
    const scope = effectScope()
    scopes.push(scope)
    const dock = scope.run(() => useDockMode(() => modes, base_sfx))

    dock.enter('b')

    expect(modes.b.on_enter).toHaveBeenCalledOnce()
  })
})

describe('useDockMode — leaving', () => {
  test('leave clears the mode, runs on_leave, and plays the base sound for the mode left', () => {
    const { dock, modes } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    dock.leave()

    expect(dock.mode.value).toBeUndefined()
    expect(modes.a.on_leave).toHaveBeenCalledOnce()
    expect(emitSfxMock).toHaveBeenCalledTimes(1)
    expect(emitSfxMock).toHaveBeenCalledWith('ui.deselect')
  })

  test('the base sound is resolved from the mode being left', () => {
    const { dock } = host()
    dock.enter('b')
    emitSfxMock.mockClear()

    dock.leave()

    expect(emitSfxMock).toHaveBeenCalledWith('dialog.close')
  })

  test('a caller-supplied sound overrides the base sound', () => {
    const { dock } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    dock.leave('ui.rejected')

    expect(emitSfxMock).toHaveBeenCalledTimes(1)
    expect(emitSfxMock).toHaveBeenCalledWith('ui.rejected')
  })

  test('leaveSilently clears the mode and runs on_leave without any sound', () => {
    const { dock, modes } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    dock.leaveSilently()

    expect(dock.mode.value).toBeUndefined()
    expect(modes.a.on_leave).toHaveBeenCalledOnce()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('leave with no active mode does nothing', () => {
    const { dock, modes } = host()

    dock.leave()

    expect(modes.a.on_leave).not.toHaveBeenCalled()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('the exposed mode is read-only', () => {
    const { dock } = host()

    dock.mode.value = 'b'

    expect(dock.mode.value).toBeUndefined()
  })
})

describe('useDockMode — Esc', () => {
  test('registers an esc shortcut that is only live while a mode is active', () => {
    const { dock, shortcut } = host()

    expect(shortcut.combo).toBe('esc')
    expect(shortcut.when()).toBe(false)

    dock.enter('a')

    expect(shortcut.when()).toBe(true)
  })

  test('Esc leaves an esc_leaves mode, playing the base sound', () => {
    const { dock, modes, shortcut } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    const handled = shortcut.handler()

    expect(handled).toBe(true)
    expect(dock.mode.value).toBeUndefined()
    expect(modes.a.on_leave).toHaveBeenCalledOnce()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.deselect')
  })

  test('Esc does not leave a mode with esc_leaves false, yet still reports it handled', () => {
    const { dock, modes, shortcut } = host()
    dock.enter('b')
    emitSfxMock.mockClear()

    const handled = shortcut.handler()

    expect(handled).toBe(true)
    expect(dock.mode.value).toBe('b')
    expect(modes.b.on_leave).not.toHaveBeenCalled()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })
})

describe('useDockMode — dock declaration', () => {
  test('declares nothing while no mode is active', () => {
    const { modes, declare } = host()

    expect(declare()).toBeUndefined()
    expect(modes.a.keys).not.toHaveBeenCalled()
    expect(modes.b.keys).not.toHaveBeenCalled()
  })

  test('declares the active mode keys', () => {
    const { dock, declare } = host()
    dock.enter('b')

    expect(declare()).toEqual({ back_key: false })
  })

  test('declares nothing again after leaving', () => {
    const { dock, declare } = host()
    dock.enter('a')
    dock.leave()

    expect(declare()).toBeUndefined()
  })

  test('the leave handed to keys leaves the mode with the base sound', () => {
    const { dock, modes, declare } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    declare().leave_a()

    expect(dock.mode.value).toBeUndefined()
    expect(modes.a.on_leave).toHaveBeenCalledOnce()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.deselect')
  })

  test('the leave handed to keys never treats a press event as a sound override', () => {
    const { dock, declare } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    declare().leave_a(new Event('click'))

    expect(emitSfxMock).toHaveBeenCalledWith('ui.deselect')
  })
})

describe('useDockMode — unmount', () => {
  test('disposing the scope runs on_leave and plays no sound', () => {
    const { dock, modes, scope } = host()
    dock.enter('a')
    emitSfxMock.mockClear()

    scope.stop()

    expect(modes.a.on_leave).toHaveBeenCalledOnce()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('disposing with no active mode runs nothing', () => {
    const { modes, scope } = host()

    scope.stop()

    expect(modes.a.on_leave).not.toHaveBeenCalled()
    expect(modes.b.on_leave).not.toHaveBeenCalled()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })
})
