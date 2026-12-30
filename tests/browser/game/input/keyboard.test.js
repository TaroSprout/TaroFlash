import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { useKeyboard } from '@/game/input'
import { withSetup } from '@tests/helpers/mount-composable'
import { spies } from '@tests/helpers/spies'
import { InkedButton } from '@tests/support/game/components/inked-button/inked-button'

let run, keyboard

function editableText() {
  const editable = document.createElement('div')
  editable.contentEditable = 'true'

  return editable
}

beforeEach(() => {
  run = spies('flip', 'pass', 'fail')
  keyboard = withSetup(() => useKeyboard(() => ({ kind: 'studying', run })))
})

afterEach(() => {
  keyboard.unmount()
  document.body.innerHTML = ''
})

function expectNothingRan() {
  expect(run.flip).not.toHaveBeenCalled()
  expect(run.pass).not.toHaveBeenCalled()
  expect(run.fail).not.toHaveBeenCalled()
}

describe('a focused button while studying', () => {
  test.each([
    ['Space', ' '],
    ['Enter', '{Enter}']
  ])('is pressed once by %s, which never flips the card', async (_, key) => {
    const button = InkedButton.mount({ props: { label: 'Leave' }, attachTo: document.body })
    button.root.element.focus()

    await userEvent.keyboard(key)

    expect(button.emitted('press')).toHaveLength(1)
    expectNothingRan()
    button.unmount()
  })
})

describe('typing while studying', () => {
  test.each([
    ['an input', () => document.createElement('input'), 'value'],
    ['editable text', editableText, 'textContent']
  ])('puts spaces in %s and moves its cursor, and runs nothing', async (_, makeField, content) => {
    const field = makeField()
    document.body.append(field)
    field.focus()

    await userEvent.keyboard('ab{ArrowLeft} {ArrowRight}c')

    expect(field[content]).toBe('a bc')
    expectNothingRan()
  })
})
