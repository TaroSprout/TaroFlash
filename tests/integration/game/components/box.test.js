import { describe, test, expect } from 'vite-plus/test'
import { Box } from '@tests/support/game/components/box/box'

const LOOKS = ['closed', 'selected']

function mountBox(look) {
  return Box.mount({ props: { name: 'Biology', wood: 'honey', look } })
}

describe('box', () => {
  test.each(LOOKS)('writes only its name when %s, on the lid', (look) => {
    const box = mountBox(look)

    expect(box.text()).toBe('Biology')
    expect(box.lid.name.text()).toBe('Biology')
  })

  test.each(LOOKS)('stacks the back, the lid, then the front when %s', (look) => {
    const box = mountBox(look)

    expect(box.layers.map((layer) => layer.attributes('data-testid'))).toEqual([
      'box__back',
      'box__lid',
      'box__front'
    ])
  })

  test.each([
    ['closed', 0],
    ['selected', 5]
  ])('when %s, shows %i cards', (look, count) => {
    expect(mountBox(look).cards).toHaveLength(count)
  })

  test.each([
    ['closed', '168px', '325.68px'],
    ['selected', '230px', '525.65px']
  ])('when %s, is the size of its wood', (look, width, height) => {
    const { style } = mountBox(look).root.element

    expect([style.width, style.height]).toEqual([width, height])
  })
})
