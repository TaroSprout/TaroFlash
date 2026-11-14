import { describe, test, expect, vi } from 'vite-plus/test'
import { ref } from 'vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))

import {
  deckBaseSfx,
  editMode,
  importMode,
  reorderMode,
  selectMode
} from '@/views/deck/composables/deck-mode'

function makeSelection({ select_all = false, count = 0, all_selected = false } = {}) {
  return {
    select_all_mode: ref(select_all),
    selected_count: ref(count),
    all_cards_selected: ref(all_selected),
    enterSelection: vi.fn(),
    exitSelection: vi.fn(),
    toggleSelectAll: vi.fn()
  }
}

function makeActions() {
  return {
    onMoveCards: vi.fn(),
    onExportSelection: vi.fn(),
    onDeleteCards: vi.fn()
  }
}

function makeImport({ cards = [], importing = false, has_cards = false } = {}) {
  return {
    cards: ref(cards),
    importing: ref(importing),
    has_cards: ref(has_cards),
    discardDraft: vi.fn(),
    commit: vi.fn()
  }
}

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
    expect(declaration.side_dock.foot).toEqual(declaration.bottom_dock)
    expect(declaration.side_dock.top).toEqual([])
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

  test('select-all mode enables them with no explicit count', () => {
    const [, , move] = keysOf(
      selectMode(makeSelection({ select_all: true }), makeActions()).keys({ leave: vi.fn() })
    )

    expect(move.disabled).toBe(false)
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

  test('move, export and delete keys call their actions', () => {
    const actions = makeActions()
    const [, , move, export_key, remove] = keysOf(
      selectMode(makeSelection({ count: 1 }), actions).keys({ leave: vi.fn() })
    )

    move.onPress()
    export_key.onPress()
    remove.onPress()

    expect(actions.onMoveCards).toHaveBeenCalledOnce()
    expect(actions.onExportSelection).toHaveBeenCalledWith(null)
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

  test('cancel leaves, import commits, options reopen the sources', () => {
    const leave = vi.fn()
    const card_import = makeImport({ has_cards: true })
    const openSources = vi.fn()
    const [cancel, commit, options] = keysOf(importMode(card_import, openSources).keys({ leave }))

    cancel.onPress()
    commit.onPress()
    options.onPress()

    expect(leave).toHaveBeenCalledOnce()
    expect(card_import.commit).toHaveBeenCalledOnce()
    expect(openSources).toHaveBeenCalledOnce()
  })
})

describe.each([
  ['editMode', editMode, 'ui.select'],
  ['reorderMode', reorderMode, 'dialog.open']
])('%s', (_name, build, sfx) => {
  test('enters with its own sound and Esc leaves it', () => {
    const mode = build(vi.fn())

    expect(mode.sfx).toBe(sfx)
    expect(mode.esc_leaves).toBe(true)
  })

  test('entering the mode calls the sort reset', () => {
    const resetSort = vi.fn()

    build(resetSort).on_enter()

    expect(resetSort).toHaveBeenCalledOnce()
  })

  test('declares the phone and the done key, with the phone also on the side dock top', () => {
    const declaration = build(vi.fn()).keys({ leave: vi.fn() })

    expect(declaration.back_key).toBe(true)
    expect(declaration.bottom_dock.map((slot) => slot.kind)).toEqual(['taro-phone', 'key'])
    expect(declaration.side_dock.top).toEqual([declaration.bottom_dock[0]])
    expect(declaration.side_dock.foot).toEqual([declaration.bottom_dock[1]])
  })

  test('the done key is icon-only, yellow, the main key, and leaves the mode', () => {
    const leave = vi.fn()
    const slot = build(vi.fn()).keys({ leave }).bottom_dock[1]

    expect(slot.main).toBe(true)
    expect(slot.key.icon_only).toBe(true)
    expect(slot.key.palette).toBe('yellow')

    slot.key.onPress()

    expect(leave).toHaveBeenCalledOnce()
  })
})
