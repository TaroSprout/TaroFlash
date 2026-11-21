import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, ref } from 'vue'
import { config } from '@vue/test-utils'

// ── Mocks ─────────────────────────────────────────────────────────────────────

// useDeckQuery relies on @pinia/colada — mock the api module to decouple this test
// from the Pinia store lifecycle.
const { mockUseDeckQuery } = vi.hoisted(() => ({
  mockUseDeckQuery: vi.fn(() => ({ data: ref(null) }))
}))
vi.mock('@/api/decks', () => ({
  useDeckQuery: mockUseDeckQuery
}))

const { mockSettingsOpen } = vi.hoisted(() => ({ mockSettingsOpen: vi.fn() }))
vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockSettingsOpen
}))

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { value: null } }))
vi.mock('@/layout-context/context', () => ({
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

// ── Imports ───────────────────────────────────────────────────────────────────

import { useCardEditMenu } from '@/views/deck/composables/edit-menu'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'

// ── Helpers ───────────────────────────────────────────────────────────────────

function withSetup(composable, { provide } = {}) {
  let result
  const app = createApp({
    setup() {
      result = composable()
      return () => {}
    }
  })
  // Install globally configured plugins (i18n from setup.js) so useI18n() works
  for (const plugin of config.global.plugins ?? []) app.use(plugin)
  if (provide) {
    // Object.entries skips Symbol keys — iterate both string and Symbol keys
    const keys = [...Object.keys(provide), ...Object.getOwnPropertySymbols(provide)]
    for (const k of keys) app.provide(k, provide[k])
  }
  app.mount(document.createElement('div'))
  return [result, app]
}

function makeEditor({ deck_id = 1 } = {}) {
  return {
    deck_id,
    actions: { onSelectCard: vi.fn(), onExportCards: vi.fn() }
  }
}

function makeShell({ mode = 'view', is_rearranging = false } = {}) {
  return {
    mode: ref(mode),
    is_rearranging: ref(is_rearranging),
    toggleMode: vi.fn(),
    toggleRearrange: vi.fn(),
    setMode: vi.fn()
  }
}

function makeMobileEditor() {
  return { open_at: vi.fn() }
}

function setup({ editor, shell, mobile_editor, is_mobile = false } = {}) {
  layoutAnswer.value = { layout_mode: is_mobile ? 'bottom-dock' : 'side-dock' }
  const provide = {}
  if (editor !== undefined) provide[cardEditorKey] = editor
  if (shell !== undefined) provide[deckViewShellKey] = shell
  if (mobile_editor !== undefined) provide[mobileCardEditorKey] = mobile_editor

  const [result, app] = withSetup(() => useCardEditMenu(), { provide })
  return { result, app }
}

let app

beforeEach(() => {
  mockSettingsOpen.mockClear()
  mockUseDeckQuery.mockReturnValue({ data: ref(null) })
})

afterEach(() => {
  app?.unmount()
  app = null
})

// ── options shape ─────────────────────────────────────────────────────────────

describe('useCardEditMenu — options', () => {
  test('returns five options: select, rearrange, import, export, appearance', () => {
    ;({ app } = setup())
    // (app assigned above via destructuring — result unused here)
    const [result] = withSetup(() => useCardEditMenu())
    expect(result.options.value).toHaveLength(5)
    expect(result.options.value[0].value).toBe('select')
    expect(result.options.value[1].value).toBe('rearrange')
    expect(result.options.value[2].value).toBe('import')
    expect(result.options.value[3].value).toBe('export')
    expect(result.options.value[4].value).toBe('appearance')
  })

  test('all five options have disabled:true when is_rearranging', () => {
    const shell = makeShell({ is_rearranging: true })
    const r = setup({ shell })
    app = r.app
    for (const value of ['select', 'rearrange', 'import', 'export', 'appearance']) {
      const opt = r.result.options.value.find((o) => o.value === value)
      expect(opt.disabled).toBe(true)
    }
  })

  test('import has icon card-place and is never disabled by the deck being empty', () => {
    mockUseDeckQuery.mockReturnValue({ data: ref({ id: 1, card_count: 0 }) })
    const r = setup()
    app = r.app
    const opt = r.result.options.value.find((o) => o.value === 'import')
    expect(opt.icon).toBe('card-place')
    expect(opt.disabled).toBe(false)
  })

  test('none of select/rearrange/appearance are disabled when not rearranging and the deck has cards', () => {
    mockUseDeckQuery.mockReturnValue({ data: ref({ id: 1, card_count: 3 }) })
    const shell = makeShell({ is_rearranging: false })
    const r = setup({ shell })
    app = r.app
    for (const value of ['select', 'rearrange', 'appearance']) {
      const opt = r.result.options.value.find((o) => o.value === value)
      expect(opt.disabled).toBeFalsy()
    }
  })

  test('export has icon card-lift', () => {
    const r = setup()
    app = r.app
    const opt = r.result.options.value.find((o) => o.value === 'export')
    expect(opt.icon).toBe('card-lift')
  })

  test('export is disabled when the deck has zero cards', () => {
    mockUseDeckQuery.mockReturnValue({ data: ref({ id: 1, card_count: 0 }) })
    const r = setup()
    app = r.app
    const opt = r.result.options.value.find((o) => o.value === 'export')
    expect(opt.disabled).toBe(true)
  })

  test('export is enabled when the deck has cards and is not rearranging', () => {
    mockUseDeckQuery.mockReturnValue({ data: ref({ id: 1, card_count: 5 }) })
    const shell = makeShell({ is_rearranging: false })
    const r = setup({ shell })
    app = r.app
    const opt = r.result.options.value.find((o) => o.value === 'export')
    expect(opt.disabled).toBe(false)
  })

  test('is_rearranging computed reflects shell.is_rearranging', () => {
    const shell = makeShell({ is_rearranging: true })
    const r = setup({ shell })
    app = r.app
    expect(r.result.is_rearranging.value).toBe(true)
  })

  test('is_editing computed reflects shell.mode === edit', () => {
    const shell = makeShell({ mode: 'edit' })
    const r = setup({ shell })
    app = r.app
    expect(r.result.is_editing.value).toBe(true)
  })
})

// ── primaryAction ────────────────────────────────────────────────

describe('useCardEditMenu — primaryAction', () => {
  test('calls toggleRearrange when currently rearranging', () => {
    const shell = makeShell({ is_rearranging: true })
    const r = setup({ shell, is_mobile: false })
    app = r.app
    r.result.primaryAction()
    expect(shell.toggleRearrange).toHaveBeenCalledOnce()
    expect(shell.toggleMode).not.toHaveBeenCalled()
  })

  test('calls startEditing (toggleMode) when not rearranging at md+', () => {
    const shell = makeShell({ is_rearranging: false })
    const r = setup({ shell, is_mobile: false })
    app = r.app
    r.result.primaryAction()
    expect(shell.toggleMode).toHaveBeenCalledWith('edit')
    expect(shell.toggleRearrange).not.toHaveBeenCalled()
  })

  test('calls startEditing (mobile_editor.open_at) when not rearranging below md', () => {
    const shell = makeShell({ is_rearranging: false })
    const mobile_editor = makeMobileEditor()
    const r = setup({ shell, mobile_editor, is_mobile: true })
    app = r.app
    r.result.primaryAction()
    expect(mobile_editor.open_at).toHaveBeenCalledWith()
    expect(shell.toggleMode).not.toHaveBeenCalled()
  })
})

// ── startEditing ─────────────────────────────────────────────────

describe('useCardEditMenu — startEditing', () => {
  test('calls mobile_editor.open_at() with no args below md', () => {
    const mobile_editor = makeMobileEditor()
    const shell = makeShell()
    const r = setup({ shell, mobile_editor, is_mobile: true })
    app = r.app
    r.result.startEditing()
    expect(mobile_editor.open_at).toHaveBeenCalledWith()
    expect(shell.toggleMode).not.toHaveBeenCalled()
  })

  test('calls shell.toggleMode("edit") at md+', () => {
    const shell = makeShell()
    const r = setup({ shell, is_mobile: false })
    app = r.app
    r.result.startEditing()
    expect(shell.toggleMode).toHaveBeenCalledWith('edit')
  })

  test('is a no-op when below md and no mobile_editor is provided', () => {
    const shell = makeShell()
    const r = setup({ shell, is_mobile: true }) // no mobile_editor
    app = r.app
    expect(() => r.result.startEditing()).not.toThrow()
    expect(shell.toggleMode).not.toHaveBeenCalled()
  })
})

// ── onSelect dispatch ────────────────────────────────────────────

describe('useCardEditMenu — onSelect', () => {
  test('onSelect({value:"select"}) calls editor.actions.onSelectCard', () => {
    const editor = makeEditor()
    const r = setup({ editor })
    app = r.app
    r.result.onSelect({ value: 'select' })
    expect(editor.actions.onSelectCard).toHaveBeenCalledOnce()
  })

  test('onSelect({value:"rearrange"}) calls shell.toggleRearrange', () => {
    const shell = makeShell()
    const r = setup({ shell })
    app = r.app
    r.result.onSelect({ value: 'rearrange' })
    expect(shell.toggleRearrange).toHaveBeenCalledOnce()
  })

  test('onSelect({value:"edit"}) calls startEditing (toggleMode at md+)', () => {
    const shell = makeShell()
    const r = setup({ shell, is_mobile: false })
    app = r.app
    r.result.onSelect({ value: 'edit' })
    expect(shell.toggleMode).toHaveBeenCalledWith('edit')
  })

  test('onSelect({value:"import"}) calls shell.setMode("import")', () => {
    const shell = makeShell()
    const r = setup({ shell })
    app = r.app
    r.result.onSelect({ value: 'import' })
    expect(shell.setMode).toHaveBeenCalledWith('import')
  })

  test('onSelect({value:"export"}) calls editor.actions.onExportCards with the menu anchor', () => {
    const editor = makeEditor()
    const r = setup({ editor })
    app = r.app
    const anchor = document.createElement('div')
    r.result.onSelect({ value: 'export' }, anchor)
    expect(editor.actions.onExportCards).toHaveBeenCalledExactlyOnceWith(anchor)
  })

  test('onSelect({value:"appearance"}) opens settings modal with the deck', () => {
    const deck = { id: 5, title: 'Test Deck' }
    mockUseDeckQuery.mockReturnValue({ data: ref(deck) })
    const r = setup()
    app = r.app
    r.result.onSelect({ value: 'appearance' })
    expect(mockSettingsOpen).toHaveBeenCalledWith('deck-settings', {
      deck,
      initial_page: 'design',
      initial_side: 'front'
    })
  })

  test('onSelect({value:"appearance"}) is a no-op when deck data is null', () => {
    mockUseDeckQuery.mockReturnValue({ data: ref(null) })
    const r = setup()
    app = r.app
    r.result.onSelect({ value: 'appearance' })
    expect(mockSettingsOpen).not.toHaveBeenCalled()
  })

  test('onSelect with unknown value is a no-op', () => {
    const editor = makeEditor()
    const shell = makeShell()
    const r = setup({ editor, shell })
    app = r.app
    expect(() => r.result.onSelect({ value: 'unknown' })).not.toThrow()
    expect(editor.actions.onSelectCard).not.toHaveBeenCalled()
    expect(shell.toggleRearrange).not.toHaveBeenCalled()
  })
})

describe('useCardEditMenu — sources argument', () => {
  test('uses the passed editor, shell and surface with nothing provided', () => {
    const editor = makeEditor()
    const shell = makeShell({ is_rearranging: true })
    const surface = { startEditing: vi.fn() }
    const [result, host] = withSetup(() => useCardEditMenu({ editor, shell, surface }))
    app = host

    result.onSelect({ value: 'select' })
    result.onSelect({ value: 'edit' })

    expect(editor.actions.onSelectCard).toHaveBeenCalledOnce()
    expect(surface.startEditing).toHaveBeenCalledOnce()
    expect(result.is_rearranging.value).toBe(true)
  })

  test('prefers a passed source over the provided one', () => {
    const passed = makeShell({ is_rearranging: true })
    const provided = makeShell({ is_rearranging: false })
    const [result, host] = withSetup(() => useCardEditMenu({ shell: passed }), {
      provide: { [deckViewShellKey]: provided }
    })
    app = host

    result.onSelect({ value: 'rearrange' })

    expect(passed.toggleRearrange).toHaveBeenCalledOnce()
    expect(provided.toggleRearrange).not.toHaveBeenCalled()
  })
})
