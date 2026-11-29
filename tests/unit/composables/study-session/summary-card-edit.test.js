import { describe, test, expect, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { useSummaryCardEdit } from '@/views/study-session/composables/summary-card-edit'

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', state: 'unreviewed', ...overrides }
}

function makeSetup(cards = [makeCard()]) {
  const cards_ref = ref(cards)
  const editing_id = ref(null)
  const result = useSummaryCardEdit(cards_ref, editing_id)
  return { result, cards_ref, editing_id }
}

describe('useSummaryCardEdit — editing_card', () => {
  test('editing_card is undefined while no card id is being edited', () => {
    const { result } = makeSetup()
    expect(result.editing_card.value).toBeUndefined()
  })

  test('resolves editing_card from the cards list by the editing id', () => {
    const card = makeCard({ id: 42 })
    const { result, editing_id } = makeSetup([card])

    editing_id.value = 42

    expect(result.editing_card.value).toEqual(card)
  })

  test('an editing id not in the list resolves editing_card to undefined', () => {
    const { result, editing_id } = makeSetup([makeCard({ id: 1 })])

    editing_id.value = 999

    expect(result.editing_card.value).toBeUndefined()
  })

  test('clearing the editing id resolves editing_card to undefined', () => {
    const { result, editing_id } = makeSetup([makeCard({ id: 42 })])
    editing_id.value = 42

    editing_id.value = null

    expect(result.editing_card.value).toBeUndefined()
  })

  test('editing_card tracks the cards list reactively — a card dropped from the list resolves to undefined', () => {
    const { result, cards_ref, editing_id } = makeSetup([makeCard({ id: 42 })])
    editing_id.value = 42
    expect(result.editing_card.value).toBeDefined()

    cards_ref.value = []

    expect(result.editing_card.value).toBeUndefined()
  })
})

describe('useSummaryCardEdit — editor handle', () => {
  test('flipEditor reaches the registered editor handle', () => {
    const { result } = makeSetup()
    const handle = { flip: vi.fn() }
    result.registerEditor(handle)

    result.flipEditor()

    expect(handle.flip).toHaveBeenCalledOnce()
  })

  test('flipEditor is a no-op when no editor is registered', () => {
    const { result } = makeSetup()

    expect(() => result.flipEditor()).not.toThrow()
  })

  test('unregistering the editor handle clears it', () => {
    const { result } = makeSetup()
    const handle = { flip: vi.fn() }
    result.registerEditor(handle)

    result.unregisterEditor(handle)
    result.flipEditor()

    expect(handle.flip).not.toHaveBeenCalled()
  })

  test('unregistering a stale editor handle after a newer one registered leaves the newer handle intact', () => {
    const { result } = makeSetup()
    const old_handle = { flip: vi.fn() }
    const new_handle = { flip: vi.fn() }

    result.registerEditor(old_handle)
    result.registerEditor(new_handle)
    result.unregisterEditor(old_handle)
    result.flipEditor()

    expect(new_handle.flip).toHaveBeenCalledOnce()
    expect(old_handle.flip).not.toHaveBeenCalled()
  })
})
