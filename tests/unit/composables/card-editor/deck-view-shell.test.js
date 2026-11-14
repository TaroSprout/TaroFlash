import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'

const { emitSfxMock } = vi.hoisted(() => ({ emitSfxMock: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: emitSfxMock }))

import { useDeckViewShell } from '@/views/deck/composables/view-shell'

function makeModes() {
  const mode = ref()
  return {
    mode,
    enter: vi.fn((next) => {
      mode.value = next
    }),
    leave: vi.fn(() => {
      mode.value = undefined
    })
  }
}

// useLocalRef reads/writes localStorage — reset between tests so state
// from one test doesn't bleed into the next.
beforeEach(() => {
  localStorage.clear()
  emitSfxMock.mockReset()
})

describe('useDeckViewShell', () => {
  // ── Initial state ──────────────────────────────────────────────────────────

  test('starts in view mode', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.mode.value).toBe('view')
  })

  test('is_view is true when mode is view', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.is_view.value).toBe(true)
  })

  test('grid_size defaults to md', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.grid_size.value).toBe('md')
  })

  // ── grid_size mobile-first default (TARO-222) ──────────────────────────────
  // The first-time default depends on viewport width via useMatchMedia('w<md').
  // media-query.ts caches compiled queries at module scope, so each case resets
  // modules and swaps in a width-specific matchMedia mock before importing.

  describe('grid_size mobile-first default', () => {
    let realMatchMedia

    beforeEach(() => {
      realMatchMedia = window.matchMedia
      vi.resetModules()
    })

    afterEach(() => {
      window.matchMedia = realMatchMedia
    })

    function mockViewport(isMobile) {
      window.matchMedia = vi.fn(() => ({
        matches: isMobile,
        addEventListener: () => {},
        removeEventListener: () => {}
      }))
    }

    async function freshShell() {
      const { useDeckViewShell: fresh } = await import('@/views/deck/composables/view-shell')
      return fresh(makeModes())
    }

    test('defaults to base (Dense) on mobile with no stored choice', async () => {
      mockViewport(true)
      const shell = await freshShell()
      expect(shell.grid_size.value).toBe('base')
    })

    test('defaults to md on non-mobile with no stored choice', async () => {
      mockViewport(false)
      const shell = await freshShell()
      expect(shell.grid_size.value).toBe('md')
    })

    test('a stored choice is not overridden on mobile', async () => {
      localStorage.setItem('deck-grid-size', JSON.stringify('xl'))
      mockViewport(true)
      const shell = await freshShell()
      expect(shell.grid_size.value).toBe('xl')
    })
  })

  // ── setMode ────────────────────────────────────────────────────────────────

  test('setMode to a non-view mode enters it through the dock mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.setMode('edit')
    expect(modes.enter).toHaveBeenCalledWith('edit', undefined)
    expect(shell.mode.value).toBe('edit')
    expect(shell.is_view.value).toBe(false)
  })

  test('setMode to import reports import', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setMode('import')
    expect(shell.mode.value).toBe('import')
  })

  test('setMode to view leaves the dock mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.setMode('edit')
    shell.setMode('view')
    expect(modes.leave).toHaveBeenCalledOnce()
    expect(shell.mode.value).toBe('view')
  })

  test('setMode forwards an explicit chime to the dock mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.setMode('edit', 'ui.deselect')
    expect(modes.enter).toHaveBeenCalledWith('edit', 'ui.deselect')
  })

  test('setMode does nothing and resolves immediately when already in new_mode', async () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    await expect(shell.setMode('view')).resolves.toBeUndefined()
    expect(modes.enter).not.toHaveBeenCalled()
    expect(modes.leave).not.toHaveBeenCalled()
  })

  test('setMode returns a Promise that resolves only after notifyModeSettled is called', async () => {
    const shell = useDeckViewShell(makeModes())
    let settled = false
    const p = shell.setMode('edit').then(() => {
      settled = true
    })
    await Promise.resolve()
    expect(settled).toBe(false)
    shell.notifyModeSettled()
    await p
    expect(settled).toBe(true)
  })

  test('the shell plays no sound itself on a mode change', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setMode('edit')
    shell.setMode('view')
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('reorder mode reads as the base view', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    modes.enter('reorder')
    expect(shell.mode.value).toBe('view')
    expect(shell.is_view.value).toBe(true)
  })

  test('notifyModeSettled resolves all pending setMode promises', async () => {
    const shell = useDeckViewShell(makeModes())
    const p1 = shell.setMode('edit')
    const p2 = shell.setMode('view')
    shell.notifyModeSettled()
    await Promise.all([p1, p2])
  })

  test('notifyModeSettled is idempotent — second call does nothing when no waiter', () => {
    const shell = useDeckViewShell(makeModes())
    expect(() => {
      shell.notifyModeSettled()
      shell.notifyModeSettled()
    }).not.toThrow()
  })

  // ── toggleMode ─────────────────────────────────────────────────────────────

  test('toggleMode enters target mode when in view', () => {
    const shell = useDeckViewShell(makeModes())
    shell.toggleMode('edit')
    expect(shell.mode.value).toBe('edit')
  })

  test('toggleMode falls back to view when target is already active', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setMode('edit')
    shell.toggleMode('edit')
    expect(shell.mode.value).toBe('view')
  })

  test('toggleMode switches between two non-view modes without going through view first', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.setMode('edit')
    shell.toggleMode('import')
    expect(shell.mode.value).toBe('import')
    expect(modes.leave).not.toHaveBeenCalled()
  })

  test('toggleMode returns a Promise', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.toggleMode('edit')).toBeInstanceOf(Promise)
  })

  // ── exitMode ───────────────────────────────────────────────────────────────

  test('exitMode returns to view mode', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setMode('import')
    shell.exitMode()
    expect(shell.mode.value).toBe('view')
    expect(shell.is_view.value).toBe(true)
  })

  test('exitMode forwards its chime to the dock mode leave', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.setMode('edit')
    shell.exitMode('ui.deselect')
    expect(modes.leave).toHaveBeenCalledWith('ui.deselect')
  })

  test('exitMode returns a Promise', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setMode('edit')
    expect(shell.exitMode()).toBeInstanceOf(Promise)
  })

  // ── is_rearranging / toggleRearrange ──────────────────────────────────────

  test('is_rearranging starts false', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('toggleRearrange enters the reorder mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.toggleRearrange()
    expect(modes.enter).toHaveBeenCalledWith('reorder')
    expect(shell.is_rearranging.value).toBe(true)
  })

  test('toggleRearrange while rearranging leaves the mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.toggleRearrange()
    shell.toggleRearrange()
    expect(modes.leave).toHaveBeenCalledOnce()
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('toggleRearrange plays no sound itself — the dock mode owns it', () => {
    const shell = useDeckViewShell(makeModes())
    shell.toggleRearrange()
    shell.toggleRearrange()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('entering another mode drops is_rearranging', () => {
    const shell = useDeckViewShell(makeModes())
    shell.toggleRearrange()
    shell.setMode('edit')
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('setMode(view) while rearranging is a no-op — reorder reads as view', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.toggleRearrange()
    shell.setMode('view')
    expect(modes.leave).not.toHaveBeenCalled()
    expect(shell.is_rearranging.value).toBe(true)
  })

  test('entering edit forces sort_by back to default', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setSortBy('difficulty')
    shell.setMode('edit')
    expect(shell.sort_by.value).toBe('default')
  })

  test('entering reorder forces sort_by back to default', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setSortBy('difficulty')
    shell.toggleRearrange()
    expect(shell.sort_by.value).toBe('default')
  })

  test('entering import does not force sort_by', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setSortBy('difficulty')
    shell.setMode('import')
    expect(shell.sort_by.value).toBe('difficulty')
  })

  // ── setGridSize ────────────────────────────────────────────────────────────

  test('setGridSize changes grid_size', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setGridSize('xl')
    expect(shell.grid_size.value).toBe('xl')
  })

  test('setGridSize persists across shell instances via localStorage', async () => {
    const shell1 = useDeckViewShell(makeModes())
    shell1.setGridSize('base')
    await nextTick()

    const shell2 = useDeckViewShell(makeModes())
    expect(shell2.grid_size.value).toBe('base')
  })

  // ── grid_face / setGridFace ──────────────────────────────────

  test('grid_face defaults to front', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.grid_face.value).toBe('front')
  })

  test('setGridFace changes grid_face', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setGridFace('back')
    expect(shell.grid_face.value).toBe('back')
  })

  test('setGridFace persists across shell instances via localStorage', async () => {
    const shell1 = useDeckViewShell(makeModes())
    shell1.setGridFace('back')
    await nextTick()

    const shell2 = useDeckViewShell(makeModes())
    expect(shell2.grid_face.value).toBe('back')
  })

  test('setGridFace and setGridSize are independent settings', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setGridFace('back')
    shell.setGridSize('xl')
    expect(shell.grid_face.value).toBe('back')
    expect(shell.grid_size.value).toBe('xl')
  })

  // ── sort_by / setSortBy ────────────────────────────────────────────────────

  test('sort_by starts as default', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.sort_by.value).toBe('default')
  })

  test('sort_by is non-persistent — each fresh call initializes to default regardless of prior state', async () => {
    const shell1 = useDeckViewShell(makeModes())
    shell1.setSortBy('difficulty')
    await nextTick()

    // A new instance must start at default, not pick up the previous value
    const shell2 = useDeckViewShell(makeModes())
    expect(shell2.sort_by.value).toBe('default')
  })

  test('setSortBy changes sort_by to the given key', () => {
    const shell = useDeckViewShell(makeModes())
    shell.setSortBy('difficulty')
    expect(shell.sort_by.value).toBe('difficulty')
  })

  test('setSortBy to the current value while rearranging keeps the reorder mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.toggleRearrange()
    shell.setSortBy('default')
    expect(modes.leave).not.toHaveBeenCalled()
    expect(shell.is_rearranging.value).toBe(true)
  })

  test('setSortBy to a non-default key while rearranging leaves the reorder mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.toggleRearrange()
    shell.setSortBy('difficulty')
    expect(modes.leave).toHaveBeenCalledOnce()
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('setSortBy to a non-default key outside reorder leaves no mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes)
    shell.setSortBy('difficulty')
    expect(modes.leave).not.toHaveBeenCalled()
  })

  // ── is_page_settings_open / open+closePageSettings ───────────

  test('is_page_settings_open starts false', () => {
    const shell = useDeckViewShell(makeModes())
    expect(shell.is_page_settings_open.value).toBe(false)
  })

  test('openPageSettings sets is_page_settings_open to true', () => {
    const shell = useDeckViewShell(makeModes())
    shell.openPageSettings()
    expect(shell.is_page_settings_open.value).toBe(true)
  })

  test('closePageSettings sets is_page_settings_open to false', () => {
    const shell = useDeckViewShell(makeModes())
    shell.openPageSettings()
    shell.closePageSettings()
    expect(shell.is_page_settings_open.value).toBe(false)
  })

  test('openPageSettings emits ui.press', () => {
    const shell = useDeckViewShell(makeModes())
    shell.openPageSettings()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.press')
  })

  test('closePageSettings emits ui.press', () => {
    const shell = useDeckViewShell(makeModes())
    shell.closePageSettings()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.press')
  })

  test("is_page_settings_open is shared state — one shell instance reflects another's toggle", () => {
    // Regression context: the same flag is read by both the desktop toolbar
    // popover and the mobile-footer panel, so it must be a single ref per
    // shell instance rather than re-derived independently by each caller.
    const shell = useDeckViewShell(makeModes())
    shell.openPageSettings()
    expect(shell.is_page_settings_open.value).toBe(true)
  })
})
