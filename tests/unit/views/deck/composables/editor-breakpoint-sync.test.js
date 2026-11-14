import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { ref, nextTick } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

vi.mock('@/views/deck/composables/editor-surface', () => ({ useEditorSurface: vi.fn() }))

// ── Imports ───────────────────────────────────────────────────────────────────

import { useEditorSurface } from '@/views/deck/composables/editor-surface'
import { useEditorBreakpointSync } from '@/views/deck/composables/editor-breakpoint-sync'

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeModes(mode = 'edit') {
  return {
    mode: ref(mode),
    leave: vi.fn(),
    enter: vi.fn()
  }
}

function makeEditor(pending = null) {
  return { pending_focus_client_id: ref(pending) }
}

function makeMobileEditor({ is_open = false, current = null } = {}) {
  return {
    is_open: ref(is_open),
    current: ref(current),
    open_at: vi.fn(),
    close: vi.fn()
  }
}

// Focus a fake desktop editor row so `document.activeElement.closest(...)`
// resolves to a row carrying `client_id`.
function focusDesktopRow(client_id) {
  const row = document.createElement('div')
  row.setAttribute('data-testid', 'list-item-card')
  row.dataset.clientId = client_id

  const input = document.createElement('input')
  row.appendChild(input)
  document.body.appendChild(row)
  input.focus()
}

// ── Tests ─────────────────────────────────────────────────────────────────────

let is_mobile

beforeEach(() => {
  is_mobile = ref(false)
  useEditorSurface.mockReset()
  useEditorSurface.mockReturnValue({ is_mobile })
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('useEditorBreakpointSync — shrink (desktop → mobile)', () => {
  test('leaves desktop edit and opens the mobile editor on the focused card', async () => {
    const modes = makeModes('edit')
    const editor = makeEditor()
    const mobile = makeMobileEditor()
    focusDesktopRow('cid-focused')

    useEditorBreakpointSync(modes, editor, mobile)
    is_mobile.value = true
    await nextTick()

    expect(modes.leave).toHaveBeenCalledOnce()
    expect(mobile.open_at).toHaveBeenCalledWith('cid-focused')
  })

  test('falls back to the staged card awaiting focus when nothing is focused', async () => {
    const modes = makeModes('edit')
    const editor = makeEditor('cid-staged')
    const mobile = makeMobileEditor()

    useEditorBreakpointSync(modes, editor, mobile)
    is_mobile.value = true
    await nextTick()

    expect(mobile.open_at).toHaveBeenCalledWith('cid-staged')
  })

  test('opens the mobile editor at its default when no card is focused or staged', async () => {
    const modes = makeModes('edit')
    const editor = makeEditor()
    const mobile = makeMobileEditor()

    useEditorBreakpointSync(modes, editor, mobile)
    is_mobile.value = true
    await nextTick()

    expect(mobile.open_at).toHaveBeenCalledWith(undefined)
  })

  test('does nothing when the desktop editor is not open (mode is view)', async () => {
    const modes = makeModes('view')
    const editor = makeEditor()
    const mobile = makeMobileEditor()

    useEditorBreakpointSync(modes, editor, mobile)
    is_mobile.value = true
    await nextTick()

    expect(modes.leave).not.toHaveBeenCalled()
    expect(mobile.open_at).not.toHaveBeenCalled()
  })
})

describe('useEditorBreakpointSync — grow (mobile → desktop)', () => {
  test('closes the mobile editor and enters desktop edit on the cursor card', async () => {
    is_mobile.value = true
    const modes = makeModes('view')
    const editor = makeEditor()
    const mobile = makeMobileEditor({ is_open: true, current: { client_id: 'cid-cursor' } })

    useEditorBreakpointSync(modes, editor, mobile)
    is_mobile.value = false
    await nextTick()

    expect(editor.pending_focus_client_id.value).toBe('cid-cursor')
    expect(mobile.close).toHaveBeenCalledOnce()
    expect(modes.enter).toHaveBeenCalledWith('edit')
  })

  test('does nothing when the mobile editor is not open', async () => {
    is_mobile.value = true
    const modes = makeModes('view')
    const editor = makeEditor()
    const mobile = makeMobileEditor({ is_open: false })

    useEditorBreakpointSync(modes, editor, mobile)
    is_mobile.value = false
    await nextTick()

    expect(mobile.close).not.toHaveBeenCalled()
    expect(modes.enter).not.toHaveBeenCalled()
    expect(editor.pending_focus_client_id.value).toBeNull()
  })
})
