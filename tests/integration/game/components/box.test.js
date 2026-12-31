import { describe, test, expect } from 'vite-plus/test'
import { Box } from '@tests/support/game/components/box/box'

const LOOKS = ['closed', 'selected']
const GROUPS = [{ name: 'Food' }, { name: 'Animals' }, { name: 'Travel' }, { name: 'Weather' }]

function mountBox(look, contents = {}) {
  return Box.mount({ props: { name: 'Biology', wood: 'honey', look, ...contents } })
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
    ['selected', '230px', '525.65px'],
    ['opened', '291.39px', '564.88px']
  ])('when %s, is the size of its wood', (look, width, height) => {
    const { style } = mountBox(look).root.element

    expect([style.width, style.height]).toEqual([width, height])
  })

  test('stacks the back, the inside, the lid, then the front when opened', () => {
    const box = mountBox('opened')

    expect(box.layers.map((layer) => layer.attributes('data-testid'))).toEqual([
      'box__back',
      'box__inside',
      'box__lid',
      'box__front'
    ])
  })

  test('writes the group names in the order given when opened, and its own name on the lid', () => {
    const box = mountBox('opened', { groups: GROUPS })

    expect(box.divider_names.map((name) => name.text())).toEqual([
      'Food',
      'Animals',
      'Travel',
      'Weather'
    ])
    expect(box.lid.name.text()).toBe('Biology')
  })

  test.each([
    [0, []],
    [1, ['401.13']],
    [2, ['315', '401.13']],
    [3, ['229', '315', '401.13']],
    [4, ['143', '229', '315', '401.13']],
    [5, ['143', '229', '315', '401.13']]
  ])('fills the places from the front with %i groups, up to four', (count, tops) => {
    const groups = [...GROUPS, { name: 'Sport' }].slice(0, count)
    const box = mountBox('opened', { groups })

    expect(box.dividers.map((divider) => divider.attributes('y'))).toEqual(tops)
    expect(box.divider_names).toHaveLength(tops.length)
  })

  test("stands each group's cards in front of its divider and behind the next one", () => {
    const box = mountBox('opened', { groups: GROUPS, loose: true })
    const back_to_front = box.dividers.flatMap((divider, index) => [divider, box.runs[index]])
    const steps = back_to_front
      .slice(1)
      .map(({ element }, index) => back_to_front[index].element.compareDocumentPosition(element))

    expect(box.runs).toHaveLength(box.dividers.length)
    expect(steps).toEqual(steps.map(() => Node.DOCUMENT_POSITION_FOLLOWING))
  })

  test.each([
    [0, '401.13'],
    [1, '315'],
    [4, '58']
  ])('gives loose cards a plain divider at the back of %i groups', (count, top) => {
    const box = mountBox('opened', { groups: GROUPS.slice(0, count), loose: true })

    expect(box.dividers[0].attributes('y')).toBe(top)
    expect(box.dividers).toHaveLength(count + 1)
    expect(box.divider_names).toHaveLength(count)
  })

  test.each(LOOKS)('keeps its groups and loose cards out of sight when %s', (look) => {
    const box = mountBox(look, { groups: GROUPS, loose: true })

    expect(box.dividers).toHaveLength(0)
    expect(box.runs).toHaveLength(0)
    expect(box.text()).toBe('Biology')
  })
})
