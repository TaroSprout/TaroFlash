import { describe, test, expect, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { useSessionNavigator } from '@/views/study-session/composables/session-navigator'

function makeNavigator() {
  const presenter = {
    position: ref({ phase: 'study', stage: 'studying', overlay: null }),
    can_edit: ref(true),
    editing: ref(false),
    is_selecting: ref(false),
    open_category: ref(null),
    summary_editing_card_id: ref(null),
    dispatch: vi.fn()
  }

  return { presenter, nav: useSessionNavigator(presenter) }
}

describe('useSessionNavigator', () => {
  test('reads its position and readouts from the presenter', () => {
    const { presenter, nav } = makeNavigator()

    expect(nav.position).toBe(presenter.position)
    expect(nav.can_edit).toBe(presenter.can_edit)
    expect(nav.editing).toBe(presenter.editing)
    expect(nav.is_selecting).toBe(presenter.is_selecting)
    expect(nav.open_category).toBe(presenter.open_category)
    expect(nav.summary_editing_card_id).toBe(presenter.summary_editing_card_id)
  })

  test.each([
    ['openSettings', [], { kind: 'open-settings' }],
    ['startEdit', [], { kind: 'edit' }],
    ['stopEdit', [], { kind: 'stop-edit' }],
    ['showStats', [], { kind: 'show-stats' }],
    ['openCategory', ['stuck'], { kind: 'open-category', category: 'stuck' }],
    ['closeCategory', [], { kind: 'close-category' }],
    ['enterSelection', [], { kind: 'enter-selection' }],
    ['exitSelection', [], { kind: 'exit-selection' }],
    ['startSummaryEdit', [4], { kind: 'summary-edit', card_id: 4 }],
    ['back', [], { kind: 'back' }],
    ['dismiss', [], { kind: 'dismiss' }],
    ['leave', [], { kind: 'leave' }]
  ])('%s dispatches its intent to the presenter', (method, args, intent) => {
    const { presenter, nav } = makeNavigator()

    nav[method](...args)

    expect(presenter.dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'intent', intent })
  })
})
