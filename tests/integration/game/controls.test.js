import { describe, test, expect } from 'vite-plus/test'
import { GameControls } from '@tests/support/game/controls/controls'

const PHONE = { width: 390, height: 844, sidebar: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }

function controlsWith(props) {
  return GameControls.mount({ props: { space: PHONE, has_pouch: true, ...props } })
}

describe('the pouch', () => {
  test('is left out when the user has none with them', () => {
    const controls = controlsWith({ has_pouch: false })

    expect(controls.exists).toBe(true)
    expect(controls.pouch.exists).toBe(false)
  })

  test.each([
    ['in the top right corner', PHONE, '-28px'],
    ['lower down beside a sidebar', DUO_CLOSED, '58px']
  ])('sits %s', (_, space, top) => {
    const controls = controlsWith({ space })
    const { style } = controls.pouch_place.element

    expect(controls.pouch.exists).toBe(true)
    expect(style.right).toBe('-65px')
    expect(style.top).toBe(top)
  })
})
