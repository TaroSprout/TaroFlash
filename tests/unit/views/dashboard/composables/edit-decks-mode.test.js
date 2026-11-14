import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))

import { editDecksMode } from '@/views/dashboard/composables/edit-decks-mode'

describe('editDecksMode', () => {
  test('leaves on escape and sounds the dialog-open role on entry', () => {
    const mode = editDecksMode()

    expect(mode.esc_leaves).toBe(true)
    expect(mode.sfx).toBe('dialog.open')
  })

  test('the bottom dock is the phone then a main done key that leaves', () => {
    const leave = vi.fn()
    const { bottom_dock } = editDecksMode().keys({ leave })
    const [phone, done] = bottom_dock

    expect(phone).toEqual({ kind: 'taro-phone' })
    expect(done.kind).toBe('key')
    expect(done.main).toBe(true)
    expect(done.key).toMatchObject({
      icon: 'stop',
      label: 'dashboard.dock.done-label',
      palette: 'yellow',
      icon_only: true
    })

    done.key.onPress()
    expect(leave).toHaveBeenCalledOnce()
  })

  test('the side dock puts the phone on top and the done key at the foot', () => {
    const { bottom_dock, side_dock } = editDecksMode().keys({ leave: vi.fn() })

    expect(side_dock.top).toEqual([bottom_dock[0]])
    expect(side_dock.foot).toEqual([bottom_dock[1]])
  })
})
