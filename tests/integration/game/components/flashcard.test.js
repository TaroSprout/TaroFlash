import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { motionStoreStub } from '@tests/fixtures/motion'
import { Flashcard } from '@tests/support/game/components/flashcard/flashcard'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const TEXT = { front_text: 'Capital of Japan', back_text: 'Tokyo' }

function mountCard(props) {
  return Flashcard.mount({ props: { ...TEXT, ...props }, stubs: { transition: false } })
}

beforeEach(() => {
  motion.prefers_reduced_motion = false
})

describe('flashcard', () => {
  test.each([
    ['prompt', undefined, TEXT.front_text],
    ['prompt', 'prompt', TEXT.front_text],
    ['answer', 'answer', TEXT.back_text]
  ])('shows the %s when side is %s', (face, side, text) => {
    const card = mountCard({ side })

    expect(card[face].text()).toBe(text)
    expect(card.text()).toBe(text)
  })

  test('keeps the last side when side is dropped', async () => {
    const card = mountCard({ side: 'answer' })

    await card.setProps({ side: undefined })

    expect(card.answer.text()).toBe(TEXT.back_text)
    expect(card.prompt.exists()).toBe(false)
  })

  test('turns the old side away before the new one turns in', async () => {
    const card = mountCard({ side: 'prompt' })

    await card.setProps({ side: 'answer' })

    const [leaving] = card.turns_of(card.prompt)
    expect(leaving.vars.rotateY).toBe(60)
    expect(card.answer.exists()).toBe(false)

    leaving.progress(1)
    await vi.waitFor(() => expect(card.answer.exists()).toBe(true))

    expect(card.prompt.exists()).toBe(false)
    expect(card.turns_of(card.answer)).toHaveLength(1)
  })

  test('swaps sides at once under reduced motion', async () => {
    motion.prefers_reduced_motion = true
    const card = mountCard({ side: 'prompt' })

    await card.setProps({ side: 'answer' })

    expect(card.answer.exists()).toBe(true)
    expect(card.prompt.exists()).toBe(false)
    expect(card.turns_of(card.answer)).toEqual([])
  })
})
