import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { nextTick, ref, shallowRef } from 'vue'

const { emitSfxMock, layoutMode, roomy, atLeastMock, useColumnWidthMock } = vi.hoisted(() => {
  const atLeastMock = vi.fn()
  return {
    emitSfxMock: vi.fn(),
    layoutMode: { value: undefined },
    roomy: { value: undefined },
    atLeastMock,
    useColumnWidthMock: vi.fn(() => ({ atLeast: atLeastMock }))
  }
})
vi.mock('@/sfx/bus', () => ({ emitSfx: emitSfxMock }))
vi.mock('@/composables/ui/column-width', () => ({ useColumnWidth: useColumnWidthMock }))
vi.mock('@/layout-context/context', () => ({
  useLayoutContext: () => ({ answer: layoutMode.value })
}))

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
const root = ref(null)

beforeEach(() => {
  localStorage.clear()
  emitSfxMock.mockReset()
  roomy.value = ref(true)
  layoutMode.value = shallowRef(null)
  atLeastMock.mockReset()
  atLeastMock.mockImplementation(() => roomy.value)
  useColumnWidthMock.mockClear()
})

describe('useDeckViewShell', () => {
  // ── Initial state ──────────────────────────────────────────────────────────

  test('starts in view mode', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.mode.value).toBe('view')
  })

  test('is_view is true when mode is view', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.is_view.value).toBe(true)
  })

  test('grid_size defaults to md', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.grid_size.value).toBe('md')
  })

  describe('grid_size default from the content column width', () => {
    test('measures the content column of the root element against the md token', () => {
      useDeckViewShell(makeModes(), root)
      expect(useColumnWidthMock).toHaveBeenCalledWith(root, 'content')
      expect(atLeastMock).toHaveBeenCalledWith('--column-content-md')
    })

    test('defaults to base (Dense) in a narrow column with no stored choice', () => {
      roomy.value = ref(false)
      const shell = useDeckViewShell(makeModes(), root)
      expect(shell.grid_size.value).toBe('base')
    })

    test('defaults to md in a roomy column with no stored choice', () => {
      const shell = useDeckViewShell(makeModes(), root)
      expect(shell.grid_size.value).toBe('md')
    })

    test('follows the column when it crosses the token', () => {
      roomy.value = ref(true)
      const shell = useDeckViewShell(makeModes(), root)
      expect(shell.grid_size.value).toBe('md')
      roomy.value.value = false
      expect(shell.grid_size.value).toBe('base')
    })

    test('a stored choice is not overridden in a narrow column', () => {
      localStorage.setItem('deck-grid-size', JSON.stringify('xl'))
      roomy.value = ref(false)
      const shell = useDeckViewShell(makeModes(), root)
      expect(shell.grid_size.value).toBe('xl')
    })
  })

  // ── setMode ────────────────────────────────────────────────────────────────

  test('setMode to a non-view mode enters it through the dock mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.setMode('edit')
    expect(modes.enter).toHaveBeenCalledWith('edit', undefined)
    expect(shell.mode.value).toBe('edit')
    expect(shell.is_view.value).toBe(false)
  })

  test('setMode to import reports import', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setMode('import')
    expect(shell.mode.value).toBe('import')
  })

  test('setMode to view leaves the dock mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.setMode('edit')
    shell.setMode('view')
    expect(modes.leave).toHaveBeenCalledOnce()
    expect(shell.mode.value).toBe('view')
  })

  test('setMode forwards an explicit chime to the dock mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.setMode('edit', 'ui.deselect')
    expect(modes.enter).toHaveBeenCalledWith('edit', 'ui.deselect')
  })

  test('setMode does nothing and resolves immediately when already in new_mode', async () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    await expect(shell.setMode('view')).resolves.toBeUndefined()
    expect(modes.enter).not.toHaveBeenCalled()
    expect(modes.leave).not.toHaveBeenCalled()
  })

  test('setMode returns a Promise that resolves only after notifyModeSettled is called', async () => {
    const shell = useDeckViewShell(makeModes(), root)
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
    const shell = useDeckViewShell(makeModes(), root)
    shell.setMode('edit')
    shell.setMode('view')
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('reorder mode reads as the base view', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    modes.enter('reorder')
    expect(shell.mode.value).toBe('view')
    expect(shell.is_view.value).toBe(true)
  })

  test('notifyModeSettled resolves all pending setMode promises', async () => {
    const shell = useDeckViewShell(makeModes(), root)
    const p1 = shell.setMode('edit')
    const p2 = shell.setMode('view')
    shell.notifyModeSettled()
    await Promise.all([p1, p2])
  })

  test('notifyModeSettled is idempotent — second call does nothing when no waiter', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(() => {
      shell.notifyModeSettled()
      shell.notifyModeSettled()
    }).not.toThrow()
  })

  // ── toggleMode ─────────────────────────────────────────────────────────────

  test('toggleMode enters target mode when in view', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.toggleMode('edit')
    expect(shell.mode.value).toBe('edit')
  })

  test('toggleMode falls back to view when target is already active', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setMode('edit')
    shell.toggleMode('edit')
    expect(shell.mode.value).toBe('view')
  })

  test('toggleMode switches between two non-view modes without going through view first', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.setMode('edit')
    shell.toggleMode('import')
    expect(shell.mode.value).toBe('import')
    expect(modes.leave).not.toHaveBeenCalled()
  })

  test('toggleMode returns a Promise', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.toggleMode('edit')).toBeInstanceOf(Promise)
  })

  // ── exitMode ───────────────────────────────────────────────────────────────

  test('exitMode returns to view mode', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setMode('import')
    shell.exitMode()
    expect(shell.mode.value).toBe('view')
    expect(shell.is_view.value).toBe(true)
  })

  test('exitMode forwards its chime to the dock mode leave', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.setMode('edit')
    shell.exitMode('ui.deselect')
    expect(modes.leave).toHaveBeenCalledWith('ui.deselect')
  })

  test('exitMode returns a Promise', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setMode('edit')
    expect(shell.exitMode()).toBeInstanceOf(Promise)
  })

  // ── is_rearranging / toggleRearrange ──────────────────────────────────────

  test('is_rearranging starts false', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('toggleRearrange enters the reorder mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.toggleRearrange()
    expect(modes.enter).toHaveBeenCalledWith('reorder')
    expect(shell.is_rearranging.value).toBe(true)
  })

  test('toggleRearrange while rearranging leaves the mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.toggleRearrange()
    shell.toggleRearrange()
    expect(modes.leave).toHaveBeenCalledOnce()
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('toggleRearrange plays no sound itself — the dock mode owns it', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.toggleRearrange()
    shell.toggleRearrange()
    expect(emitSfxMock).not.toHaveBeenCalled()
  })

  test('entering another mode drops is_rearranging', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.toggleRearrange()
    shell.setMode('edit')
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('setMode(view) while rearranging is a no-op — reorder reads as view', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.toggleRearrange()
    shell.setMode('view')
    expect(modes.leave).not.toHaveBeenCalled()
    expect(shell.is_rearranging.value).toBe(true)
  })

  test('entering import does not force sort_by', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setSortBy('difficulty')
    shell.setMode('import')
    expect(shell.sort_by.value).toBe('difficulty')
  })

  // ── setGridSize ────────────────────────────────────────────────────────────

  test('setGridSize changes grid_size', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setGridSize('xl')
    expect(shell.grid_size.value).toBe('xl')
  })

  test('setGridSize persists across shell instances via localStorage', async () => {
    const shell1 = useDeckViewShell(makeModes(), root)
    shell1.setGridSize('base')
    await nextTick()

    const shell2 = useDeckViewShell(makeModes(), root)
    expect(shell2.grid_size.value).toBe('base')
  })

  // ── grid_face / setGridFace ──────────────────────────────────

  test('grid_face defaults to front', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.grid_face.value).toBe('front')
  })

  test('setGridFace changes grid_face', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setGridFace('back')
    expect(shell.grid_face.value).toBe('back')
  })

  test('setGridFace persists across shell instances via localStorage', async () => {
    const shell1 = useDeckViewShell(makeModes(), root)
    shell1.setGridFace('back')
    await nextTick()

    const shell2 = useDeckViewShell(makeModes(), root)
    expect(shell2.grid_face.value).toBe('back')
  })

  test('setGridFace and setGridSize are independent settings', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setGridFace('back')
    shell.setGridSize('xl')
    expect(shell.grid_face.value).toBe('back')
    expect(shell.grid_size.value).toBe('xl')
  })

  // ── sort_by / setSortBy ────────────────────────────────────────────────────

  test('sort_by starts as default', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.sort_by.value).toBe('default')
  })

  test('sort_by is non-persistent — each fresh call initializes to default regardless of prior state', async () => {
    const shell1 = useDeckViewShell(makeModes(), root)
    shell1.setSortBy('difficulty')
    await nextTick()

    // A new instance must start at default, not pick up the previous value
    const shell2 = useDeckViewShell(makeModes(), root)
    expect(shell2.sort_by.value).toBe('default')
  })

  test('setSortBy changes sort_by to the given key', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.setSortBy('difficulty')
    expect(shell.sort_by.value).toBe('difficulty')
  })

  test('setSortBy to the current value while rearranging keeps the reorder mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.toggleRearrange()
    shell.setSortBy('default')
    expect(modes.leave).not.toHaveBeenCalled()
    expect(shell.is_rearranging.value).toBe(true)
  })

  test('setSortBy to a non-default key while rearranging leaves the reorder mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.toggleRearrange()
    shell.setSortBy('difficulty')
    expect(modes.leave).toHaveBeenCalledOnce()
    expect(shell.is_rearranging.value).toBe(false)
  })

  test('setSortBy to a non-default key outside reorder leaves no mode', () => {
    const modes = makeModes()
    const shell = useDeckViewShell(modes, root)
    shell.setSortBy('difficulty')
    expect(modes.leave).not.toHaveBeenCalled()
  })

  test('is_desktop_page_settings_open starts false', () => {
    const shell = useDeckViewShell(makeModes(), root)
    expect(shell.is_desktop_page_settings_open.value).toBe(false)
  })

  test('openPageSettings sets is_desktop_page_settings_open to true on desktop', () => {
    layoutMode.value.value = { layout_mode: 'desktop' }
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    expect(shell.is_desktop_page_settings_open.value).toBe(true)
  })

  test('closePageSettings sets is_desktop_page_settings_open to false', () => {
    layoutMode.value.value = { layout_mode: 'desktop' }
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    shell.closePageSettings()
    expect(shell.is_desktop_page_settings_open.value).toBe(false)
  })

  test('openPageSettings emits ui.press', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.press')
  })

  test('closePageSettings emits ui.press', () => {
    const shell = useDeckViewShell(makeModes(), root)
    shell.closePageSettings()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.press')
  })

  test('page settings stay closed off desktop even once opened', () => {
    layoutMode.value.value = { layout_mode: 'phone' }
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    expect(shell.is_desktop_page_settings_open.value).toBe(false)
  })

  test('page settings close when the layout leaves desktop', () => {
    layoutMode.value.value = { layout_mode: 'desktop' }
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    layoutMode.value.value = { layout_mode: 'phone' }
    expect(shell.is_desktop_page_settings_open.value).toBe(false)
  })

  test('page settings reopen on returning to desktop if they were left open', () => {
    layoutMode.value.value = { layout_mode: 'desktop' }
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    layoutMode.value.value = { layout_mode: 'phone' }
    layoutMode.value.value = { layout_mode: 'desktop' }
    expect(shell.is_desktop_page_settings_open.value).toBe(true)
  })

  test('page settings stay closed on returning to desktop if closed meanwhile', () => {
    layoutMode.value.value = { layout_mode: 'desktop' }
    const shell = useDeckViewShell(makeModes(), root)
    shell.openPageSettings()
    layoutMode.value.value = { layout_mode: 'phone' }
    shell.closePageSettings()
    layoutMode.value.value = { layout_mode: 'desktop' }
    expect(shell.is_desktop_page_settings_open.value).toBe(false)
  })
})
