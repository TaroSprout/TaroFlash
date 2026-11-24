import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'

const { mockUseDockDeclaration } = vi.hoisted(() => ({ mockUseDockDeclaration: vi.fn() }))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

vi.mock('@/composables/dock/declarations', () => ({
  useDockDeclaration: mockUseDockDeclaration
}))

import { slotOfKind } from '@tests/helpers/dock-slots'
import { useDeckDock } from '@/views/deck/composables/deck-dock'

const OPTIONS = [
  { label: 'Select', value: 'select', icon: 'data-check' },
  { label: 'Rearrange', value: 'rearrange', icon: 'rearrange' },
  { label: 'Import', value: 'import', icon: 'card-place' },
  { label: 'Export', value: 'export', icon: 'card-lift' },
  { label: 'Appearance', value: 'appearance', icon: 'align-horizontal-frame', disabled: false }
]

function declare({ loading = false, has_cards = true, options = OPTIONS } = {}) {
  const modes = { enter: vi.fn() }
  const surface = { openNewCard: vi.fn(), startEditing: vi.fn() }
  const menu = { options: ref(options), onSelect: vi.fn() }

  useDeckDock({ loading: ref(loading), has_cards: ref(has_cards), modes, surface, menu })

  const declaration = mockUseDockDeclaration.mock.calls.at(-1)[0]()

  return { declaration, modes, surface, menu }
}

beforeEach(() => {
  mockUseDockDeclaration.mockClear()
})

describe('useDeckDock', () => {
  test('while loading, declares only the back key with empty docks', () => {
    const { declaration } = declare({ loading: true })

    expect(declaration).toEqual({
      back_key: true,
      bottom_dock: [],
      side_dock: { top: [], foot: [] }
    })
  })

  test('the bottom dock orders phone, page settings, new card, More', () => {
    const { declaration } = declare()

    expect(declaration.back_key).toBe(true)
    expect(declaration.bottom_dock.map((slot) => slot.kind)).toEqual([
      'taro-phone',
      'key',
      'key',
      'more'
    ])
    expect(declaration.bottom_dock[1].key.popover).toBe('page-settings')
    expect(declaration.bottom_dock[2].main).toBe(true)
  })

  test('the side dock holds new card, edit, page settings, More below', () => {
    const { declaration } = declare()

    expect(declaration.side_dock.top).toEqual([])
    expect(declaration.side_dock.foot.map((slot) => slot.kind)).toEqual([
      'key',
      'key',
      'key',
      'more'
    ])
    expect(declaration.side_dock.foot[0].main).toBe(true)
    expect(declaration.side_dock.foot[1].key.icon).toBe('edit')
    expect(declaration.side_dock.foot[2].key.popover).toBe('page-settings')
  })

  test('the edit key enters edit mode through the surface', () => {
    const { declaration, surface } = declare()

    declaration.side_dock.foot[1].key.onPress()

    expect(surface.startEditing).toHaveBeenCalledOnce()
  })

  test('the edit key is labelled with the dock edit-label copy key', () => {
    const { declaration } = declare()

    expect(declaration.side_dock.foot[1].key.label).toBe('deck-view.dock.edit-label')
  })

  test('the edit key is disabled with no cards and enabled with cards', () => {
    expect(declare({ has_cards: false }).declaration.side_dock.foot[1].key.disabled).toBe(true)
    expect(declare({ has_cards: true }).declaration.side_dock.foot[1].key.disabled).toBe(false)
  })

  test('the bottom dock has no edit key', () => {
    const { declaration } = declare()

    expect(declaration.bottom_dock.map((slot) => slot.key?.icon)).not.toContain('edit')
  })

  test('the new card key opens a new card on the editor surface', () => {
    const { declaration, surface } = declare()

    declaration.bottom_dock[2].key.onPress()

    expect(surface.openNewCard).toHaveBeenCalledOnce()
  })

  test('the new card key is neutral (no palette) in both docks', () => {
    const { declaration } = declare()

    expect(declaration.bottom_dock[2].key.palette).toBeUndefined()
    expect(declaration.side_dock.foot[0].key.palette).toBeUndefined()
  })

  test('More carries one item per menu option, in order', () => {
    const { declaration } = declare()

    expect(slotOfKind(declaration.bottom_dock, 'more').items.map((item) => item.label)).toEqual(
      OPTIONS.map((option) => option.label)
    )
  })

  test.each([
    ['Select', 'select'],
    ['Rearrange', 'reorder'],
    ['Import', 'import']
  ])('picking %s enters the %s mode instead of the menu handler', (label, mode) => {
    const { declaration, modes, menu } = declare()

    slotOfKind(declaration.bottom_dock, 'more')
      .items.find((item) => item.label === label)
      .onPick(null)

    expect(modes.enter).toHaveBeenCalledWith(mode)
    expect(menu.onSelect).not.toHaveBeenCalled()
  })

  test('picking Export hands the option and the anchor to the menu handler', () => {
    const { declaration, modes, menu } = declare()
    const anchor = document.createElement('div')

    slotOfKind(declaration.bottom_dock, 'more')
      .items.find((item) => item.label === 'Export')
      .onPick(anchor)

    expect(menu.onSelect).toHaveBeenCalledExactlyOnceWith(OPTIONS[3], anchor)
    expect(modes.enter).not.toHaveBeenCalled()
  })

  test('picking Appearance goes to the menu handler without a mode change', () => {
    const { declaration, modes, menu } = declare()

    slotOfKind(declaration.bottom_dock, 'more')
      .items.find((item) => item.label === 'Appearance')
      .onPick(null)

    expect(menu.onSelect).toHaveBeenCalledExactlyOnceWith(OPTIONS[4], null)
    expect(modes.enter).not.toHaveBeenCalled()
  })

  test('an empty deck disables Select, Rearrange and Export only', () => {
    const { declaration } = declare({ has_cards: false })

    const disabled = slotOfKind(declaration.bottom_dock, 'more')
      .items.filter((item) => item.disabled)
      .map((item) => item.label)

    expect(disabled).toEqual(['Select', 'Rearrange', 'Export'])
  })

  test('a deck with cards leaves every option enabled', () => {
    const { declaration } = declare({ has_cards: true })

    expect(slotOfKind(declaration.bottom_dock, 'more').items.some((item) => item.disabled)).toBe(
      false
    )
  })

  test('an option the menu already disables stays disabled with cards', () => {
    const { declaration } = declare({
      options: [{ label: 'Import', value: 'import', icon: 'card-place', disabled: true }]
    })

    expect(slotOfKind(declaration.bottom_dock, 'more').items[0].disabled).toBe(true)
  })

  test('an option without an icon falls back to an empty icon', () => {
    const { declaration } = declare({ options: [{ label: 'Bare', value: 'appearance' }] })

    expect(slotOfKind(declaration.bottom_dock, 'more').items[0].icon).toBe('')
  })
})
