import { describe, test, expect, vi } from 'vite-plus/test'
import { spies, stateWithSpies } from '@tests/helpers/spies'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

import {
  deckBaseSfx,
  editMode,
  importMode,
  reorderMode,
  selectMode
} from '@/views/deck/composables/deck-mode'

function makeSelection({ select_all = false, count = 0, all_selected = false } = {}) {
  return stateWithSpies(
    { select_all_mode: select_all, selected_count: count, all_cards_selected: all_selected },
    'enterSelection',
    'exitSelection',
    'toggleSelectAll'
  )
}

const makeActions = () => spies('onMoveCards', 'onExportSelection', 'onDeleteCards')

const makeImport = (state) =>
  stateWithSpies(
    { cards: [], importing: false, has_cards: false, ...state },
    'discardDraft',
    'commit'
  )

function keysOf(declaration) {
  return declaration.bottom_dock.filter((slot) => slot.kind === 'key').map((slot) => slot.key)
}

describe('deckBaseSfx', () => {
  test.each([
    ['select', 'ui.deselect'],
    ['import', 'ui.select'],
    ['edit', 'ui.select'],
    ['reorder', 'dialog.close']
  ])('%s resolves its leave sound', (mode, sfx) => {
    expect(deckBaseSfx(mode)).toBe(sfx)
  })
})

describe('selectMode', () => {
  test('enters and leaves selection through the selection controller', () => {
    const selection = makeSelection()
    const mode = selectMode(selection, makeActions())

    mode.on_enter()
    mode.on_leave()

    expect(selection.enterSelection).toHaveBeenCalledOnce()
    expect(selection.exitSelection).toHaveBeenCalledOnce()
  })

  test('Esc leaves it', () => {
    expect(selectMode(makeSelection(), makeActions()).esc_leaves).toBe(true)
  })

  test('declares the back key and five keys with delete as the main key', () => {
    const declaration = selectMode(makeSelection(), makeActions()).keys({ leave: vi.fn() })

    expect(declaration.back_key).toBe(true)
    expect(declaration.bottom_dock).toHaveLength(5)
    expect(declaration.bottom_dock.at(-1).main).toBe(true)
    expect(declaration.side_dock.top).toEqual([declaration.bottom_dock[0]])
    expect(declaration.side_dock.foot).toEqual(declaration.bottom_dock.slice(1))
  })

  test('the cancel key leaves the mode', () => {
    const leave = vi.fn()
    const [cancel] = keysOf(selectMode(makeSelection(), makeActions()).keys({ leave }))

    cancel.onPress()

    expect(leave).toHaveBeenCalledOnce()
  })

  test('move, export and delete are disabled with nothing selected', () => {
    const [, , move, export_key, remove] = keysOf(
      selectMode(makeSelection(), makeActions()).keys({ leave: vi.fn() })
    )

    expect([move.disabled, export_key.disabled, remove.disabled]).toEqual([true, true, true])
  })

  test('a selection count enables them and badges delete', () => {
    const [, , move, export_key, remove] = keysOf(
      selectMode(makeSelection({ count: 3 }), makeActions()).keys({ leave: vi.fn() })
    )

    expect([move.disabled, export_key.disabled, remove.disabled]).toEqual([false, false, false])
    expect(remove.badge).toBe(3)
    expect(remove.palette).toBe('danger')
  })

  test('select-all mode with every card unticked keeps them disabled and badges delete 0', () => {
    const [, , move, export_key, remove] = keysOf(
      selectMode(makeSelection({ select_all: true }), makeActions()).keys({ leave: vi.fn() })
    )

    expect([move.disabled, export_key.disabled, remove.disabled]).toEqual([true, true, true])
    expect(remove.badge).toBe(0)
  })

  test('select-all mode with a positive count enables them', () => {
    const [, , move, export_key, remove] = keysOf(
      selectMode(makeSelection({ select_all: true, count: 4 }), makeActions()).keys({
        leave: vi.fn()
      })
    )

    expect([move.disabled, export_key.disabled, remove.disabled]).toEqual([false, false, false])
    expect(remove.badge).toBe(4)
  })

  test('the select-all key toggles, and flips its icon once every card is selected', () => {
    const selection = makeSelection()
    const idle = keysOf(selectMode(selection, makeActions()).keys({ leave: vi.fn() }))[1]

    idle.onPress()

    expect(selection.toggleSelectAll).toHaveBeenCalledOnce()
    expect(idle.icon).toBe('data-check')

    const all = keysOf(
      selectMode(makeSelection({ all_selected: true }), makeActions()).keys({ leave: vi.fn() })
    )[1]

    expect(all.icon).toBe('close-window-remove')
  })

  test('the select-all key keeps one id across both selection states', () => {
    const idle = keysOf(selectMode(makeSelection(), makeActions()).keys({ leave: vi.fn() }))[1]
    const all = keysOf(
      selectMode(makeSelection({ all_selected: true }), makeActions()).keys({ leave: vi.fn() })
    )[1]

    expect(idle.id).toBe('select-all')
    expect(all.id).toBe(idle.id)
    expect(all.label).not.toBe(idle.label)
  })

  test('move, export and delete keys call their actions', () => {
    const actions = makeActions()
    const [, , move, export_key, remove] = keysOf(
      selectMode(makeSelection({ count: 1 }), actions).keys({ leave: vi.fn() })
    )

    move.onPress()
    const anchor = document.createElement('div')
    export_key.onPress(anchor)
    remove.onPress()

    expect(actions.onMoveCards).toHaveBeenCalledOnce()
    expect(actions.onExportSelection).toHaveBeenCalledExactlyOnceWith(anchor)
    expect(actions.onDeleteCards).toHaveBeenCalledOnce()
  })
})

describe('importMode', () => {
  test('Esc does not leave it', () => {
    expect(importMode(makeImport(), vi.fn()).esc_leaves).toBe(false)
  })

  test('entering opens the sources, leaving discards the draft', () => {
    const card_import = makeImport()
    const openSources = vi.fn()
    const mode = importMode(card_import, openSources)

    mode.on_enter()
    mode.on_leave()

    expect(openSources).toHaveBeenCalledOnce()
    expect(card_import.discardDraft).toHaveBeenCalledOnce()
  })

  test('the import key is disabled with no cards and badged with the card count', () => {
    const empty = keysOf(importMode(makeImport(), vi.fn()).keys({ leave: vi.fn() }))[1]
    const filled = keysOf(
      importMode(makeImport({ cards: [1, 2], has_cards: true }), vi.fn()).keys({ leave: vi.fn() })
    )[1]

    expect(empty.disabled).toBe(true)
    expect(filled.disabled).toBe(false)
    expect(filled.badge).toBe(2)
  })

  test('the import key is disabled and loading while importing', () => {
    const key = keysOf(
      importMode(makeImport({ has_cards: true, importing: true }), vi.fn()).keys({
        leave: vi.fn()
      })
    )[1]

    expect(key.disabled).toBe(true)
    expect(key.loading).toBe(true)
  })

  test('cancel sits in the side dock top group, the rest in the foot', () => {
    const declaration = importMode(makeImport(), vi.fn()).keys({ leave: vi.fn() })

    expect(declaration.side_dock.top).toEqual([declaration.bottom_dock[0]])
    expect(declaration.side_dock.foot).toEqual(declaration.bottom_dock.slice(1))
    expect(declaration.bottom_dock).toHaveLength(3)
  })

  test('cancel leaves and import commits', () => {
    const leave = vi.fn()
    const card_import = makeImport({ has_cards: true })
    const [cancel, commit] = keysOf(importMode(card_import, vi.fn()).keys({ leave }))

    cancel.onPress()
    commit.onPress()

    expect(leave).toHaveBeenCalledOnce()
    expect(card_import.commit).toHaveBeenCalledOnce()
  })

  test('the options key names the import-sources popover and has no press handler', () => {
    const options = keysOf(importMode(makeImport(), vi.fn()).keys({ leave: vi.fn() }))[2]

    expect(options.popover).toBe('import-sources')
    expect(options.onPress).toBeUndefined()
  })
})

describe('editMode side dock', () => {
  test('puts a new-card key above the done key', () => {
    const declaration = editMode(vi.fn()).keys({ leave: vi.fn() })

    expect(declaration.side_dock.top).toEqual([])
    expect(declaration.side_dock.foot).toHaveLength(2)
    expect(declaration.side_dock.foot[0].key.icon).toBe('card-add')
    expect(declaration.side_dock.foot[1]).toBe(declaration.bottom_dock[1])
  })

  test('the new-card key calls the add-card handler', () => {
    const addCard = vi.fn()
    const declaration = editMode(addCard).keys({ leave: vi.fn() })

    declaration.side_dock.foot[0].key.onPress()

    expect(addCard).toHaveBeenCalledOnce()
  })

  test('the bottom dock keeps only the phone and the done key', () => {
    const declaration = editMode(vi.fn()).keys({ leave: vi.fn() })

    expect(declaration.bottom_dock.map((slot) => slot.kind)).toEqual(['taro-phone', 'key'])
  })

  test('reorder mode has no new-card key in the side dock', () => {
    const declaration = reorderMode().keys({ leave: vi.fn() })

    expect(declaration.side_dock.foot.map((slot) => slot.key.icon)).not.toContain('card-add')
  })
})

describe.each([
  ['editMode', () => editMode(), 'ui.select'],
  ['reorderMode', reorderMode, 'dialog.open']
])('%s', (_name, build, sfx) => {
  test('enters with its own sound and Esc leaves it', () => {
    const mode = build()

    expect(mode.sfx).toBe(sfx)
    expect(mode.esc_leaves).toBe(true)
  })

  test('declares no enter hook of its own', () => {
    expect(build().on_enter).toBeUndefined()
  })

  test('declares the phone and the done key, keeping the phone off the side dock', () => {
    const declaration = build().keys({ leave: vi.fn() })

    expect(declaration.back_key).toBe(true)
    expect(declaration.bottom_dock.map((slot) => slot.kind)).toEqual(['taro-phone', 'key'])
    expect(declaration.side_dock.top).toEqual([])
    expect(declaration.side_dock.foot).toEqual([declaration.bottom_dock[1]])
  })

  test('the done key is icon-only, yellow, the main key, and leaves the mode', () => {
    const leave = vi.fn()
    const slot = build().keys({ leave }).bottom_dock[1]

    expect(slot.main).toBe(true)
    expect(slot.key.icon_only).toBe(true)
    expect(slot.key.palette).toBe('yellow')

    slot.key.onPress()

    expect(leave).toHaveBeenCalledOnce()
  })
})
