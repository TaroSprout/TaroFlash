import { describe, test, expect } from 'vite-plus/test'
import { resolveDock, dockSlotKey } from '@/components/dock/resolve'

const key = (label, main = false) => ({
  kind: 'key',
  key: { icon: 'plus', label, onPress: () => {} },
  main
})

describe('resolveDock', () => {
  test('an empty declaration list resolves to no back key, an empty row and empty side groups', () => {
    expect(resolveDock([])).toEqual({
      back_key: false,
      bottom_dock: [],
      side_dock: { top: [], foot: [] }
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
      const winner = [key('a')]
      const lower = [key('b'), key('c')]

      expect(resolveDock([{ bottom_dock: winner }, { bottom_dock: lower }]).bottom_dock).toEqual(
        winner
      )
    })

    test('a declaration without a row falls through to the next that has one', () => {
      const row = [key('a')]

      expect(resolveDock([{ back_key: true }, { bottom_dock: row }]).bottom_dock).toEqual(row)
    })

    test('null from the winner resolves to null, hiding the row, even above a lower row', () => {
      expect(resolveDock([{ bottom_dock: null }, { bottom_dock: [key('a')] }]).bottom_dock).toBe(
        null
      )
    })

    test('no declaration setting a row resolves to an empty row', () => {
      expect(resolveDock([{ back_key: true }]).bottom_dock).toEqual([])
    })
  })

  describe('side_dock', () => {
    test('top and foot are each taken from the first declaration that sets that group', () => {
      const top = [key('top')]
      const foot = [key('foot')]

      const resolved = resolveDock([
        { side_dock: { top } },
        { side_dock: { top: [key('x')], foot } }
      ])

      expect(resolved.side_dock).toEqual({ top, foot })
    })

    test('a group nobody sets resolves to an empty list', () => {
      const top = [key('top')]

      expect(resolveDock([{ side_dock: { top } }]).side_dock).toEqual({ top, foot: [] })
    })

    test('declarations that leave it unset fall through', () => {
      const foot = [key('foot')]

      expect(resolveDock([{ back_key: true }, { side_dock: { foot } }]).side_dock).toEqual({
        top: [],
        foot
      })
    })

    test('null with nothing above it resolves to null', () => {
      expect(resolveDock([{ side_dock: null }, { side_dock: { top: [key('a')] } }]).side_dock).toBe(
        null
      )
    })

    test('null stops the walk but keeps the groups already gathered above it', () => {
      const top = [key('top')]

      const resolved = resolveDock([
        { side_dock: { top } },
        { side_dock: null },
        { side_dock: { foot: [key('foot')] } }
      ])

      expect(resolved.side_dock).toEqual({ top, foot: [] })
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
      const resolved = resolveDock([{ bottom_dock: [key('a')] }])

      expect(resolved.bottom_dock[0].key.icon_only).toBeUndefined()
    })
  })
})

describe('dockSlotKey', () => {
  const press = (label, icon = 'plus') => ({
    kind: 'key',
    key: { icon, label, onPress: () => {} }
  })
  const popover = (name, icon = 'plus') => ({
    kind: 'key',
    key: { icon, label: 'ignored', popover: name }
  })

  test('the taro-phone and more slots key by their kind', () => {
    expect(dockSlotKey({ kind: 'taro-phone' })).toBe('taro-phone')
    expect(dockSlotKey({ kind: 'more', items: [] })).toBe('more')
  })

  test('a press key keys by its label and icon', () => {
    expect(dockSlotKey(press('Add', 'plus'))).toBe('key|press:Add|plus')
  })

  test('a popover key keys by its popover name and icon, not its label', () => {
    expect(dockSlotKey(popover('page-settings', 'gear'))).toBe('key|popover:page-settings|gear')
  })

  test('the key is independent of the slot position, handler identity and main flag', () => {
    const first = { ...press('Add'), main: true }
    const second = press('Add')

    expect(dockSlotKey(first)).toBe(dockSlotKey(second))
  })

  test('keys that differ in label, icon or kind differ', () => {
    const keys = [
      dockSlotKey(press('Add', 'plus')),
      dockSlotKey(press('Edit', 'plus')),
      dockSlotKey(press('Add', 'pencil')),
      dockSlotKey(popover('Add', 'plus')),
      dockSlotKey({ kind: 'more', items: [] })
    ]

    expect(new Set(keys).size).toBe(keys.length)
  })
})
