import { describe, test, expect } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { useHeldOrder } from '@/views/dashboard/deck-grid/held-order'

const [A, B, C] = ['a', 'b', 'c'].map((id) => ({ id }))

function setup() {
  const decks = shallowRef([A, B, C])
  return { decks, ...useHeldOrder(decks) }
}

describe('useHeldOrder', () => {
  test('shows the list as given until a drop, then the dropped order', () => {
    const { order, hold } = setup()
    expect(order.value).toEqual([A, B, C])

    hold([B, A, C])

    expect(order.value).toEqual([B, A, C])
  })

  test('the next list replaces the dropped order', () => {
    const { decks, order, hold } = setup()
    hold([B, A, C])

    decks.value = [C, B, A]

    expect(order.value).toEqual([C, B, A])
  })

  test('releasing goes back to the list as given', () => {
    const { order, hold } = setup()
    const release = hold([B, A, C])

    release()

    expect(order.value).toEqual([A, B, C])
  })

  test('releasing an earlier drop keeps the later one', () => {
    const { order, hold } = setup()
    const releaseFirst = hold([B, A, C])
    hold([B, C, A])

    releaseFirst()

    expect(order.value).toEqual([B, C, A])
  })
})
