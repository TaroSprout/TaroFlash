import { describe, test, expect } from 'vite-plus/test'
import { resolveDock, dockSlotKey } from '@/composables/dock/resolve'
import { keySlot, popoverSlot } from '@tests/helpers/dock-slots'

describe('resolveDock', () => {
  test('an empty declaration list resolves to no back key, an empty row and empty side groups', () => {
    expect(resolveDock([])).toEqual({
      back_key: false,
      bottom_dock: [],
      side_dock: { top: [], foot: [], phone: true }
    })
  })

  describe('back_key', () => {
    test('the first declaration that sets it wins', () => {
      expect(resolveDock([{ back_key: true }, { back_key: false }]).back_key).toBe(true)
    })

    test('an explicit false from the winner beats a later true', () => {
      expect(resolveDock([{ back_key: false }, { back_key: true }]).back_key).toBe(false)
    })

    test('declarations that leave it unset fall through to the next one', () => {
      expect(resolveDock([{}, { bottom_dock: [] }, { back_key: true }]).back_key).toBe(true)
    })
  })

  describe('bottom_dock', () => {
    test('the first declaration that sets a row wins and replaces the lower row whole', () => {
      const winner = [keySlot('a')]
      const lower = [keySlot('b'), keySlot('c')]

      expect(resolveDock([{ bottom_dock: winner }, { bottom_dock: lower }]).bottom_dock).toEqual(
        winner
      )
    })

    test('a declaration without a row falls through to the next that has one', () => {
      const row = [keySlot('a')]

      expect(resolveDock([{ back_key: true }, { bottom_dock: row }]).bottom_dock).toEqual(row)
    })

    test('null from the winner resolves to null, hiding the row, even above a lower row', () => {
      expect(
        resolveDock([{ bottom_dock: null }, { bottom_dock: [keySlot('a')] }]).bottom_dock
      ).toBe(null)
    })

    test('no declaration setting a row resolves to an empty row', () => {
      expect(resolveDock([{ back_key: true }]).bottom_dock).toEqual([])
    })
  })

  describe('side_dock', () => {
    test('top and foot are each taken from the first declaration that sets that group', () => {
      const top = [keySlot('top')]
      const foot = [keySlot('foot')]

      const resolved = resolveDock([
        { side_dock: { top } },
        { side_dock: { top: [keySlot('x')], foot } }
      ])

      expect(resolved.side_dock).toEqual({ top, foot, phone: true })
    })

    test('a group nobody sets resolves to an empty list', () => {
      const top = [keySlot('top')]

      expect(resolveDock([{ side_dock: { top } }]).side_dock).toEqual({
        top,
        foot: [],
        phone: true
      })
    })

    test('declarations that leave it unset fall through', () => {
      const foot = [keySlot('foot')]

      expect(resolveDock([{ back_key: true }, { side_dock: { foot } }]).side_dock).toEqual({
        top: [],
        foot,
        phone: true
      })
    })

    test('phone is taken from the first declaration that sets it and defaults on', () => {
      expect(
        resolveDock([{ side_dock: { phone: false } }, { side_dock: { phone: true } }]).side_dock
          .phone
      ).toBe(false)
      expect(resolveDock([{ side_dock: { top: [] } }]).side_dock.phone).toBe(true)
    })

    test('a phone-only declaration above null survives the null', () => {
      expect(resolveDock([{ side_dock: { phone: false } }, { side_dock: null }]).side_dock).toEqual(
        { top: [], foot: [], phone: false }
      )
    })

    test('null with nothing above it resolves to null', () => {
      expect(
        resolveDock([{ side_dock: null }, { side_dock: { top: [keySlot('a')] } }]).side_dock
      ).toBe(null)
    })

    test('null stops the walk but keeps the groups already gathered above it', () => {
      const top = [keySlot('top')]

      const resolved = resolveDock([
        { side_dock: { top } },
        { side_dock: null },
        { side_dock: { foot: [keySlot('foot')] } }
      ])

      expect(resolved.side_dock).toEqual({ top, foot: [], phone: true })
    })
  })

  describe('icon_only', () => {
    test('a key declared icon_only keeps the flag on the resolved key', () => {
      const slot = {
        kind: 'key',
        main: true,
        key: { icon: 'stop', label: 'Done', icon_only: true, onPress: () => {} }
      }

      const resolved = resolveDock([{ bottom_dock: [slot] }])

      expect(resolved.bottom_dock[0].key.icon_only).toBe(true)
    })

    test('a key that leaves it unset resolves without it', () => {
      const resolved = resolveDock([{ bottom_dock: [keySlot('a')] }])

      expect(resolved.bottom_dock[0].key.icon_only).toBeUndefined()
    })
  })
})

describe('dockSlotKey', () => {
  test('the taro-phone and more slots key by their kind', () => {
    expect(dockSlotKey({ kind: 'taro-phone' })).toBe('taro-phone')
    expect(dockSlotKey({ kind: 'more', items: [] })).toBe('more')
  })

  test('a press key keys by its label and icon', () => {
    expect(dockSlotKey(keySlot('Add', false, 'plus'))).toBe('key|press:Add|plus')
  })

  test('a popover key keys by its popover name and icon, not its label', () => {
    expect(dockSlotKey(popoverSlot('page-settings', 'gear'))).toBe('key|popover:page-settings|gear')
  })

  test('a press key with an id keys on the id alone, ignoring label and icon', () => {
    const slot = (label, icon) => ({
      kind: 'key',
      key: { id: 'select-all', label, icon, onPress: () => {} }
    })

    expect(dockSlotKey(slot('Select all', 'plus'))).toBe('key|press:select-all')
    expect(dockSlotKey(slot('Deselect all', 'minus'))).toBe(dockSlotKey(slot('Select all', 'plus')))
  })

  test('press keys with different ids differ even when label and icon match', () => {
    const slot = (id) => ({
      kind: 'key',
      key: { id, label: 'Add', icon: 'plus', onPress: () => {} }
    })

    expect(dockSlotKey(slot('a'))).not.toBe(dockSlotKey(slot('b')))
  })

  test('a popover key ignores an id and keys by popover name and icon', () => {
    const slot = popoverSlot('page-settings', 'gear')
    slot.key.id = 'x'

    expect(dockSlotKey(slot)).toBe('key|popover:page-settings|gear')
  })

  test('the key is independent of the slot position, handler identity and main flag', () => {
    const first = { ...keySlot('Add'), main: true }
    const second = keySlot('Add')

    expect(dockSlotKey(first)).toBe(dockSlotKey(second))
  })

  test('keys that differ in label, icon or kind differ', () => {
    const keys = [
      dockSlotKey(keySlot('Add', false, 'plus')),
      dockSlotKey(keySlot('Edit', false, 'plus')),
      dockSlotKey(keySlot('Add', false, 'pencil')),
      dockSlotKey(popoverSlot('Add', 'plus')),
      dockSlotKey({ kind: 'more', items: [] })
    ]

    expect(new Set(keys).size).toBe(keys.length)
  })
})
