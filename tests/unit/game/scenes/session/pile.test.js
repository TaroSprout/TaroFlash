import { describe, test, expect } from 'vite-plus/test'
import { pileCovers } from '@/game/scenes/session/pile'

const MOBILE = { width: 390, height: 844, sidebar: 0 }
const COVERS = { a: 'teal', b: 'rust', c: 'plum', d: 'teal', e: 'rust' }
const CARDS = Object.entries(COVERS).map(([id, cover]) => ({ id, cover }))

function lay(answers, cards = CARDS) {
  const history = answers.map((passed, index) => ({ card_id: CARDS[index].id, passed }))
  const round = { cards: CARDS.map(({ id }) => ({ card_id: id })), history }

  return pileCovers({ round }, cards, MOBILE)
}

describe('pileCovers', () => {
  test('before the first answer has only the first card’s, above the screen', () => {
    const [cover, ...others] = lay([])

    expect(others).toEqual([])
    expect(cover.placement).toEqual({ x: 84, y: -153, tilt: 0.8, scale: 1, depth: 3 })
  })

  test('fans out the last three, passed or failed, with the newest on top', () => {
    const covers = lay([true, false, true, true])
    const pile = covers.map(({ id, placement, journey }) => ({ id, ...placement, ...journey }))

    expect(pile).toMatchObject([
      { id: 'cover-b', x: 87, y: -6, tilt: 1.6, depth: 1, to: 'pile-2' },
      { id: 'cover-c', x: 85.5, y: -8, tilt: -1.2, depth: 2, to: 'pile-1' },
      { id: 'cover-d', x: 84, y: -10, tilt: 0.8, depth: 3, to: 'pile-0' },
      { id: 'cover-e', x: 84, y: -153, tilt: 0.8, depth: 3, to: 'above' }
    ])
  })

  test('gives each card its own colour, and skips one it has no card for', () => {
    const covers = lay([true, true], CARDS.slice(1))

    expect(covers.map(({ id, props }) => [id, props.color])).toEqual([
      ['cover-b', 'rust'],
      ['cover-c', 'plum']
    ])
  })
})
