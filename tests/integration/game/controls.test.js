import { describe, test, expect, vi } from 'vite-plus/test'
import { GameControls } from '@tests/support/game/controls/controls'

const PHONE = { width: 390, height: 844, sidebar: 0, cutout: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84, cutout: 0 }

const FOOT = { x: 195, y: 780 }

const COUNTS = { beads: 1234, fortune: 12 }

const LINE = { thoughts: [[{ text: 'It got 120.' }]], over: 195 }

function actionOf(label, onPress = vi.fn()) {
  return { label, spot: FOOT, onPress }
}

function controlsWith(props) {
  const defaults = { space: PHONE, has_pouch: true, action: null, line: null, counts: null }

  return GameControls.mount({ props: { ...defaults, ...props } })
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

describe('the counts', () => {
  test('are left out while the scene offers none', () => {
    const controls = controlsWith()

    expect(controls.exists).toBe(true)
    expect(controls.counts).toEqual([])
  })

  test('are the beads, then the Fortune', () => {
    const controls = controlsWith({ counts: COUNTS })

    expect(controls.counts.map((count) => count.text())).toEqual(['1,234', '12'])
  })

  test.each([
    ['on a phone', PHONE, ['142px', '176px']],
    ['lower down beside a sidebar', DUO_CLOSED, ['228px', '262px']]
  ])('sit under the pouch %s', (_, space, tops) => {
    const controls = controlsWith({ space, counts: COUNTS })
    const styles = controls.count_places.map(({ element }) => element.style)

    expect(styles.map(({ right }) => right)).toEqual(['10px', '10px'])
    expect(styles.map(({ top }) => top)).toEqual(tops)
  })

  test('are between the pouch and the line and action', () => {
    const controls = controlsWith({ counts: COUNTS, line: LINE, action: actionOf('Leave') })
    const { pouch_place, count_places, line_place, action_place } = controls
    const layers = Array.from(controls.root.element.children)
    const counts = count_places.map(({ element }) => element)

    expect(layers).toEqual([
      pouch_place.element,
      ...counts,
      line_place.element,
      action_place.element
    ])
  })
})

describe('the dealer’s line', () => {
  test('has no bubble while the scene offers none', () => {
    const controls = controlsWith()

    expect(controls.exists).toBe(true)
    expect(controls.bubble.exists).toBe(false)
  })

  test('is in a bubble between the pouch and the action', () => {
    const controls = controlsWith({ line: LINE, action: actionOf('Leave') })
    const { pouch_place, line_place, action_place } = controls
    const layers = Array.from(controls.root.element.children)

    expect(controls.bubble.text()).toBe('It got 120.')
    expect(layers).toEqual([pouch_place.element, line_place.element, action_place.element])
  })
})

describe('the action', () => {
  test('has no button while the scene offers none', () => {
    const controls = controlsWith()

    expect(controls.exists).toBe(true)
    expect(controls.action.exists).toBe(false)
  })

  test('is a button at its spot, after the pouch', () => {
    const controls = controlsWith({ action: actionOf('Collect') })
    const { style } = controls.action_place.element
    const layers = Array.from(controls.root.element.children)

    expect(controls.action.label.text()).toBe('Collect')
    expect(style.left).toBe('195px')
    expect(style.top).toBe('780px')
    expect(layers).toEqual([controls.pouch_place.element, controls.action_place.element])
  })

  test('runs when the button is pressed', async () => {
    const onPress = vi.fn()
    const controls = controlsWith({ action: actionOf('Collect', onPress) })

    await controls.action.trigger('click')

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  test('is a new button when its word changes', async () => {
    const controls = controlsWith({ action: actionOf('Collect') })
    const collect = controls.action.root.element

    await controls.setProps({ action: actionOf('Leave') })

    expect(controls.action.label.text()).toBe('Leave')
    expect(controls.action.root.element).not.toBe(collect)
  })
})
