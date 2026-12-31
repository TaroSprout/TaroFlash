import { describe, test, expect, vi } from 'vite-plus/test'
import { GameControls } from '@tests/support/game/controls/controls'

const PHONE = { width: 390, height: 844, sidebar: 0, cutout: 0 }

const FOOT = { x: 195, y: 780 }

const LINE = { thoughts: [[{ text: 'It got 120.' }]], over: 195 }

function actionOf(label, onPress = vi.fn()) {
  return { label, spot: FOOT, onPress }
}

function controlsWith(props) {
  const defaults = { space: PHONE, action: null, line: null }

  return GameControls.mount({ props: { ...defaults, ...props } })
}

describe('the dealer’s line', () => {
  test('has no bubble while the scene offers none', () => {
    const controls = controlsWith()

    expect(controls.exists).toBe(true)
    expect(controls.bubble.exists).toBe(false)
  })

  test('is in a bubble behind the action', () => {
    const controls = controlsWith({ line: LINE, action: actionOf('Leave') })
    const { line_place, action_place } = controls
    const layers = Array.from(controls.root.element.children)

    expect(controls.bubble.text()).toBe('It got 120.')
    expect(layers).toEqual([line_place.element, action_place.element])
  })
})

describe('the action', () => {
  test('has no button while the scene offers none', () => {
    const controls = controlsWith()

    expect(controls.exists).toBe(true)
    expect(controls.action.exists).toBe(false)
  })

  test('is a button at its spot', () => {
    const controls = controlsWith({ action: actionOf('Collect') })
    const { style } = controls.action_place.element

    expect(controls.action.label.text()).toBe('Collect')
    expect(style.left).toBe('195px')
    expect(style.top).toBe('780px')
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
