import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { emitSfx } from '@/sfx/bus'
import { InkedButton } from '@tests/support/game/components/inked-button/inked-button'

const MIRRORED = '-scale-x-100'

beforeEach(() => {
  vi.mocked(emitSfx).mockClear()
})

describe('inked button', () => {
  test('is a real button showing its label', () => {
    const button = InkedButton.mount({ props: { label: 'Collect' } })

    expect(button.root.element.tagName).toBe('BUTTON')
    expect(button.attr('type')).toBe('button')
    expect(button.label.text()).toBe('Collect')
  })

  test('presses once, with one sound, for one click', async () => {
    const button = InkedButton.mount({ props: { label: 'Collect' } })

    await button.trigger('click')

    expect(button.emitted('press')).toHaveLength(1)
    expect(vi.mocked(emitSfx).mock.calls).toEqual([['ui.press']])
  })

  test('mirrors only the flourish after the word', () => {
    const button = InkedButton.mount({ props: { label: 'Collect' } })
    const mirrored = button.flourishes.map((flourish) => flourish.classes(MIRRORED))

    expect(mirrored).toEqual([false, true])
  })
})
