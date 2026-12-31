import { describe, test, expect, beforeAll, beforeEach, vi } from 'vite-plus/test'
import { LID_RISE } from '@/game/components/box/size'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { Box } from '@tests/support/game/components/box/box'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const BELOW_UP = ['shut', 'ajar']
const GROUPS = [{ name: 'Food' }, { name: 'Animals' }, { name: 'Travel' }, { name: 'Weather' }]

function mountBox(lid, props = {}) {
  return Box.mount({ props: { name: 'Biology', wood: 'honey', lid, ...props } })
}

function mountOpenedBox(props = {}) {
  return mountBox('up', { contents: 'groups', ...props })
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
})

describe('box', () => {
  test.each(BELOW_UP)('with its lid %s, writes only its name, on the lid', (lid) => {
    const box = mountBox(lid)

    expect(box.text()).toBe('Biology')
    expect(box.lid.name.text()).toBe('Biology')
  })

  test.each(BELOW_UP)(
    'with its lid %s, stacks the back, the peek, the ledge, the lid, then the front',
    (lid) => {
      const box = mountBox(lid)

      expect(box.layers.map((layer) => layer.attributes('data-testid'))).toEqual([
        'box__back',
        'box__peek',
        'box__ledge',
        'box__lid',
        'box__front'
      ])
    }
  )

  test.each(BELOW_UP)('with its lid %s, keeps its cards drawn for the lid to slide over', (lid) => {
    expect(mountBox(lid).cards).toHaveLength(5)
  })

  test.each([
    ['shut', '230px', '445.87px'],
    ['ajar', '230px', '445.87px'],
    ['up', '230px', '445.87px']
  ])('with its lid %s, is the size of its wood', (lid, width, height) => {
    const { style } = mountBox(lid).root.element

    expect([style.width, style.height]).toEqual([width, height])
  })

  test('stacks the back, the inside, the ledge, the lid, then the front when opened', () => {
    const box = mountOpenedBox()

    expect(box.layers.map((layer) => layer.attributes('data-testid'))).toEqual([
      'box__back',
      'box__inside',
      'box__ledge',
      'box__lid',
      'box__front'
    ])
  })

  test('writes the group names in the order given when opened, and its own name on the lid', () => {
    const box = mountOpenedBox({ groups: GROUPS })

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
    [1, ['395.94']],
    [2, ['327.95', '395.94']],
    [3, ['260.07', '327.95', '395.94']],
    [4, ['192.19', '260.07', '327.95', '395.94']],
    [5, ['192.19', '260.07', '327.95', '395.94']]
  ])('fills the places from the front with %i groups, up to four', (count, tops) => {
    const groups = [...GROUPS, { name: 'Sport' }].slice(0, count)
    const box = mountOpenedBox({ groups })

    expect(box.dividers.map((divider) => divider.attributes('y'))).toEqual(tops)
    expect(box.divider_names).toHaveLength(tops.length)
  })

  test("stands each group's cards in front of its divider and behind the next one", () => {
    const box = mountOpenedBox({ groups: GROUPS, loose: true })
    const back_to_front = box.dividers.flatMap((divider, index) => [divider, box.runs[index]])
    const steps = back_to_front
      .slice(1)
      .map(({ element }, index) => back_to_front[index].element.compareDocumentPosition(element))

    expect(box.runs).toHaveLength(box.dividers.length)
    expect(steps).toEqual(steps.map(() => Node.DOCUMENT_POSITION_FOLLOWING))
  })

  test.each([
    [0, '395.94'],
    [1, '327.95'],
    [4, '125.1']
  ])('gives loose cards a plain divider at the back of %i groups', (count, top) => {
    const box = mountOpenedBox({ groups: GROUPS.slice(0, count), loose: true })

    expect(box.dividers[0].attributes('y')).toBe(top)
    expect(box.dividers).toHaveLength(count + 1)
    expect(box.divider_names).toHaveLength(count)
  })

  test.each(BELOW_UP)('with its lid %s, keeps its groups and loose cards out of sight', (lid) => {
    const box = mountBox(lid, { groups: GROUPS, loose: true })

    expect(box.dividers).toHaveLength(0)
    expect(box.runs).toHaveLength(0)
    expect(box.text()).toBe('Biology')
  })

  test('with its lid up and the peek inside, shows no dividers', () => {
    const box = mountBox('up', { contents: 'peek', groups: GROUPS, loose: true })

    expect(box.peek.exists()).toBe(true)
    expect(box.inside.exists()).toBe(false)
    expect(box.dividers).toHaveLength(0)
  })

  test('with its lid shut and groups inside, keeps their dividers', () => {
    const box = mountBox('shut', { contents: 'groups', groups: GROUPS, loose: true })

    expect(box.peek.exists()).toBe(false)
    expect(box.inside.exists()).toBe(true)
    expect(box.dividers).toHaveLength(5)
  })

  test.each([
    ['shut', 0],
    ['ajar', 79.78],
    ['up', 328.27]
  ])('first appears %s with its lid already in place', (lid, rise) => {
    const box = mountBox(lid)

    expect(box.lid_rise).toBe(rise)
    expect(box.lid_slides).toEqual([])
  })

  test('off the centre, keeps its lid shut until it is near, then slides it open', async () => {
    const box = mountBox('shut')

    await box.setProps({ is_off_centre: true })
    expect(box.lid_slides).toEqual([])

    await box.setProps({ lid: 'ajar', is_off_centre: false })

    const [slide] = box.lid_slides
    expect(box.lid_rise).toBe(0)
    expect(slide.duration()).toBe(0.3)
    expect(slide.vars.ease).toBe('out')

    slide.progress(1)
    expect(box.lid_rise).toBe(LID_RISE.ajar)
  })

  test('shut again mid-slide, turns the lid back from where it is', async () => {
    const box = mountBox('shut')
    await box.setProps({ lid: 'ajar' })
    box.lid_slides[0].progress(0.5)
    const midway = box.lid_rise

    await box.setProps({ lid: 'shut' })

    expect(midway).toBeGreaterThan(0)
    expect(midway).toBeLessThan(LID_RISE.ajar)
    expect(box.lid_rise).toBe(midway)
    expect(box.lid_slides).toHaveLength(1)

    expect(box.lid_slides[0].delay()).toBe(0)
    box.lid_slides[0].progress(1)
    expect(box.lid_rise).toBe(0)
  })

  test('slides from ajar to up, starting where the lid is', async () => {
    const box = mountBox('ajar')

    await box.setProps({ lid: 'up' })

    const [slide] = box.lid_slides
    expect(box.lid_rise).toBe(LID_RISE.ajar)
    expect(slide.duration()).toBe(0.3)

    slide.progress(1)
    expect(box.lid_rise).toBe(328.27)
  })

  test('back to ajar while rising, turns the lid back from where it is', async () => {
    const box = mountBox('ajar')
    await box.setProps({ lid: 'up' })
    box.lid_slides[0].progress(0.5)
    const midway = box.lid_rise

    await box.setProps({ lid: 'ajar' })

    expect(midway).toBeGreaterThan(LID_RISE.ajar)
    expect(midway).toBeLessThan(LID_RISE.up)
    expect(box.lid_rise).toBe(midway)
    expect(box.lid_slides).toHaveLength(1)

    box.lid_slides[0].progress(1)
    expect(box.lid_rise).toBe(LID_RISE.ajar)
  })

  test('keeps the same slide going when something else about it changes', async () => {
    const box = mountBox('shut')
    await box.setProps({ lid: 'ajar' })
    const slides = box.lid_slides

    await box.setProps({ name: 'Chemistry' })

    expect(slides).toHaveLength(1)
    expect(box.lid_slides).toEqual(slides)
  })

  test('with reduced motion, changes the lid at once', async () => {
    motion.prefers_reduced_motion = true
    const box = mountBox('shut')

    await box.setProps({ lid: 'ajar' })

    expect(box.lid_rise).toBe(LID_RISE.ajar)
    expect(box.lid_slides).toEqual([])

    await box.setProps({ lid: 'up' })

    expect(box.lid_rise).toBe(LID_RISE.up)
    expect(box.lid_slides).toEqual([])
  })
})
