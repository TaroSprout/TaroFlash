import { describe, test, expect, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { useSessionNavigator } from '@/views/study-session/composables/session-navigator'

function makeNavigator(overrides = {}) {
  const deps = {
    state: ref('studying'),
    active_card_id: ref(1),
    loading: ref(false),
    reviewed_count: ref(0),
    stop: vi.fn(),
    exit: vi.fn(),
    ...overrides
  }

  return { deps, nav: useSessionNavigator(deps) }
}

function inSummary(overrides = {}) {
  return makeNavigator({ state: ref('summary'), ...overrides })
}

describe('useSessionNavigator / starting position', () => {
  test('studying with no overlay', () => {
    const { nav } = makeNavigator()

    expect(nav.position.value).toEqual({ phase: 'study', stage: 'studying', overlay: null })
  })

  test('the summary opens on the payout', () => {
    const { nav } = inSummary()

    expect(nav.position.value).toEqual({ phase: 'summary', view: { kind: 'payout' } })
  })
})

describe('useSessionNavigator / leave', () => {
  test.each(['loading', 'cover'])('exits from %s, even with reviews counted', (stage) => {
    const { deps, nav } = makeNavigator({ state: ref(stage), reviewed_count: ref(3) })

    nav.leave()

    expect(deps.exit).toHaveBeenCalledOnce()
    expect(deps.stop).not.toHaveBeenCalled()
  })

  test('exits while studying with nothing reviewed', () => {
    const { deps, nav } = makeNavigator()

    nav.leave()

    expect(deps.exit).toHaveBeenCalledOnce()
    expect(deps.stop).not.toHaveBeenCalled()
  })

  test('stops while studying with a review counted', () => {
    const { deps, nav } = makeNavigator({ reviewed_count: ref(1) })

    nav.leave()

    expect(deps.stop).toHaveBeenCalledOnce()
    expect(deps.exit).not.toHaveBeenCalled()
  })

  test('stops while editing mid-study', () => {
    const { deps, nav } = makeNavigator({ reviewed_count: ref(1) })
    nav.startEdit()

    nav.back()

    expect(deps.stop).toHaveBeenCalledOnce()
  })

  test('exits from the summary', () => {
    const { deps, nav } = inSummary({ reviewed_count: ref(4) })

    nav.leave()

    expect(deps.exit).toHaveBeenCalledOnce()
    expect(deps.stop).not.toHaveBeenCalled()
  })
})

describe('useSessionNavigator / back and dismiss', () => {
  test('back from settings over the cover returns to the cover', () => {
    const { deps, nav } = makeNavigator({ state: ref('cover') })
    nav.openSettings()

    nav.back()

    expect(nav.position.value.overlay).toBeNull()
    expect(deps.exit).not.toHaveBeenCalled()
  })

  test('dismiss from settings over the cover exits', () => {
    const { deps, nav } = makeNavigator({ state: ref('cover') })
    nav.openSettings()

    nav.dismiss()

    expect(deps.exit).toHaveBeenCalledOnce()
  })

  test('dismiss from settings mid-study returns to studying', () => {
    const { deps, nav } = makeNavigator({ reviewed_count: ref(1) })
    nav.openSettings()

    nav.dismiss()

    expect(nav.position.value.overlay).toBeNull()
    expect(deps.stop).not.toHaveBeenCalled()
  })

  test('back from selecting goes straight to the stats', () => {
    const { nav } = inSummary()
    nav.showStats()
    nav.openCategory('new')
    nav.enterSelection()

    nav.back()

    expect(nav.position.value.view).toEqual({ kind: 'stats' })
  })

  test('back walks a summary card editor → category → stats → payout', () => {
    const { nav } = inSummary()
    nav.showStats()
    nav.openCategory('new')
    nav.startSummaryEdit(4)

    nav.back()
    expect(nav.position.value.view.mode).toEqual({ kind: 'browsing' })
    nav.back()
    expect(nav.position.value.view).toEqual({ kind: 'stats' })
    nav.back()
    expect(nav.position.value.view).toEqual({ kind: 'payout' })
  })
})

describe('useSessionNavigator / study overlays', () => {
  test('startEdit opens the editor on the active card', () => {
    const { nav } = makeNavigator()

    nav.startEdit()

    expect(nav.editing.value).toBe(true)
    expect(nav.position.value.overlay).toEqual({ kind: 'edit', card_id: 1 })
  })

  test('startEdit does nothing with no active card', () => {
    const { nav } = makeNavigator({ active_card_id: ref(undefined) })

    nav.startEdit()

    expect(nav.editing.value).toBe(false)
  })

  test.each(['loading', 'cover'])('startEdit does nothing on %s', (stage) => {
    const { nav } = makeNavigator({ state: ref(stage) })

    nav.startEdit()

    expect(nav.editing.value).toBe(false)
  })

  test('the editor closes once its card stops being the active one', () => {
    const { deps, nav } = makeNavigator()
    nav.startEdit()

    deps.active_card_id.value = 2

    expect(nav.editing.value).toBe(false)
  })

  test('settings opened over the editor returns to it on back', () => {
    const { nav } = makeNavigator()
    nav.startEdit()
    nav.openSettings()
    expect(nav.editing.value).toBe(false)

    nav.back()

    expect(nav.editing.value).toBe(true)
  })

  test('stopEdit closes the study editor', () => {
    const { nav } = makeNavigator()
    nav.startEdit()

    nav.stopEdit()

    expect(nav.editing.value).toBe(false)
  })

  test('stopEdit closes the summary card editor', () => {
    const { nav } = inSummary()
    nav.showStats()
    nav.openCategory('new')
    nav.startSummaryEdit(4)

    nav.stopEdit()

    expect(nav.summary_editing_card_id.value).toBeNull()
    expect(nav.open_category.value).toBe('new')
  })
})

describe('useSessionNavigator / can_edit', () => {
  test('is true while studying with no overlay', () => {
    expect(makeNavigator().nav.can_edit.value).toBe(true)
  })

  test('is false while loading', () => {
    expect(makeNavigator({ loading: ref(true) }).nav.can_edit.value).toBe(false)
  })

  test.each(['loading', 'cover', 'summary'])('is false in the %s state', (state) => {
    expect(makeNavigator({ state: ref(state) }).nav.can_edit.value).toBe(false)
  })

  test('is false while editing or in settings', () => {
    const editing = makeNavigator().nav
    const settings = makeNavigator().nav
    editing.startEdit()
    settings.openSettings()

    expect(editing.can_edit.value).toBe(false)
    expect(settings.can_edit.value).toBe(false)
  })
})

describe('useSessionNavigator / summary transitions', () => {
  test('openCategory only works from the stats', () => {
    const { nav } = inSummary()

    nav.openCategory('new')
    expect(nav.open_category.value).toBeNull()

    nav.showStats()
    nav.openCategory('new')
    expect(nav.open_category.value).toBe('new')
  })

  test('enterSelection and exitSelection toggle is_selecting on a category', () => {
    const { nav } = inSummary()
    nav.showStats()
    nav.openCategory('stuck')

    nav.enterSelection()
    expect(nav.is_selecting.value).toBe(true)

    nav.exitSelection()
    expect(nav.is_selecting.value).toBe(false)
  })

  test('a summary card editor cannot open while selecting', () => {
    const { nav } = inSummary()
    nav.showStats()
    nav.openCategory('new')
    nav.enterSelection()

    nav.startSummaryEdit(4)

    expect(nav.summary_editing_card_id.value).toBeNull()
    expect(nav.is_selecting.value).toBe(true)
  })

  test('closeCategory returns to the stats and resets the mode on the next open', () => {
    const { nav } = inSummary()
    nav.showStats()
    nav.openCategory('new')
    nav.enterSelection()

    nav.closeCategory()
    nav.openCategory('new')

    expect(nav.position.value.view).toEqual({
      kind: 'category',
      category: 'new',
      mode: { kind: 'browsing' }
    })
  })

  test('study overlays are not part of the summary position', () => {
    const { deps, nav } = makeNavigator()
    nav.startEdit()

    deps.state.value = 'summary'

    expect(nav.position.value).toEqual({ phase: 'summary', view: { kind: 'payout' } })
  })
})
