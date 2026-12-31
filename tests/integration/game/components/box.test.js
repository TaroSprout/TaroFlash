import { describe, test, expect, beforeAll, beforeEach, vi } from 'vite-plus/test'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { Box } from '@tests/support/game/components/box/box'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const LOOKS = ['closed', 'selected']
const GROUPS = [{ name: 'Food' }, { name: 'Animals' }, { name: 'Travel' }, { name: 'Weather' }]

function mountBox(look, contents = {}) {
  return Box.mount({ props: { name: 'Biology', wood: 'honey', look, ...contents } })
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
})

describe('box', () => {
  test.each(LOOKS)('writes only its name when %s, on the lid', (look) => {
    const box = mountBox(look)

    expect(box.text()).toBe('Biology')
    expect(box.lid.name.text()).toBe('Biology')
  })

  test.each(LOOKS)('stacks the back, the ledge, the lid, then the front when %s', (look) => {
    const box = mountBox(look)

    expect(box.layers.map((layer) => layer.attributes('data-testid'))).toEqual([
      'box__back',
      'box__ledge',
      'box__lid',
      'box__front'
    ])
  })

  test.each(LOOKS)('keeps its cards drawn when %s, for the lid to slide over', (look) => {
    expect(mountBox(look).cards).toHaveLength(5)
  })

  test.each([
    ['closed', '230px', '445.87px'],
    ['selected', '230px', '445.87px'],
    ['opened', '291.39px', '564.88px']
  ])('when %s, is the size of its wood', (look, width, height) => {
    const { style } = mountBox(look).root.element

    expect([style.width, style.height]).toEqual([width, height])
  })

  test('stacks the back, the inside, the ledge, the lid, then the front when opened', () => {
    const box = mountBox('opened')

    expect(box.layers.map((layer) => layer.attributes('data-testid'))).toEqual([
      'box__back',
      'box__inside',
      'box__ledge',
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

  test.each([
    ['closed', 0],
    ['selected', 1],
    ['opened', 1]
  ])('first appears %s with its lid already in place', (look, openness) => {
    const box = mountBox(look)

    expect(box.lid_openness).toBe(openness)
    expect(box.lid_slides).toEqual([])
  })

  test('selected off the centre, keeps its lid shut until it is near, then slides it open', async () => {
    const box = mountBox('closed')

    await box.setProps({ look: 'selected', is_off_centre: true })
    expect(box.lid_slides).toEqual([])

    await box.setProps({ is_off_centre: false })

    const [slide] = box.lid_slides
    expect(box.lid_openness).toBe(0)
    expect(slide.duration()).toBe(0.3)
    expect(slide.vars.ease).toBe('out')

    slide.progress(1)
    expect(box.lid_openness).toBe(1)
  })

  test('closed again mid-slide, turns the lid back from where it is', async () => {
    const box = mountBox('closed')
    await box.setProps({ look: 'selected' })
    box.lid_slides[0].progress(0.5)
    const midway = box.lid_openness

    await box.setProps({ look: 'closed' })

    expect(midway).toBeGreaterThan(0)
    expect(midway).toBeLessThan(1)
    expect(box.lid_openness).toBe(midway)
    expect(box.lid_slides).toHaveLength(1)

    expect(box.lid_slides[0].delay()).toBe(0)
    box.lid_slides[0].progress(1)
    expect(box.lid_openness).toBe(0)
  })

  test('keeps the same slide going when something else about it changes', async () => {
    const box = mountBox('closed')
    await box.setProps({ look: 'selected' })
    const slides = box.lid_slides

    await box.setProps({ name: 'Chemistry' })

    expect(slides).toHaveLength(1)
    expect(box.lid_slides).toEqual(slides)
  })

  test('with reduced motion, changes the lid at once', async () => {
    motion.prefers_reduced_motion = true
    const box = mountBox('closed')

    await box.setProps({ look: 'selected' })

    expect(box.lid_openness).toBe(1)
    expect(box.lid_slides).toEqual([])
  })
})
