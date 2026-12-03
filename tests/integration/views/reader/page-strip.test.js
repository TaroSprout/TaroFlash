import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, onMounted, ref } from 'vue'
import PageStripComponent from '@/views/reader/page-strip.vue'
import { PageStrip } from '@tests/support/views/reader/sections/page-strip/page-strip'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { slotStub } from '@tests/helpers/slot-stub'

const { mockUsePageStrip, captured } = vi.hoisted(() => ({
  mockUsePageStrip: vi.fn(),
  captured: { onTurn: null, ready: null }
}))

vi.mock('@/views/reader/composables/page-strip', () => ({
  usePageStrip: mockUsePageStrip
}))

function windowOf(indices, keys = indices.map((i) => i * 10)) {
  return ref(indices.map((index, n) => ({ id: index, key: keys[n], index })))
}

function mountExposed() {
  const Host = defineComponent({
    setup() {
      const strip = ref(null)
      const mounted = ref(false)
      onMounted(() => (mounted.value = true))

      return () =>
        h('div', [
          h(PageStripComponent, {
            ref: strip,
            pageCount: 4,
            twoPage: false,
            viewportWidth: 400,
            spreadKeys: [0],
            position: 0
          }),
          h('span', {
            'data-testid': 'host__exposed',
            'data-at-rest': mounted.value ? String(strip.value.at_rest) : '',
            'data-destination': mounted.value ? String(strip.value.destination) : ''
          })
        ])
    }
  })

  return PageStrip.mount_within(Host)
}

beforeEach(() => {
  captured.onTurn = null
  captured.ready = null
  mockUsePageStrip.mockImplementation((options) => {
    captured.onTurn = options.onTurn
    captured.ready = options.ready
    return {
      spreads: windowOf([0]),
      center: ref(0),
      at_rest: ref(true),
      destination: ref(10)
    }
  })
})

describe('PageStrip', () => {
  test('renders one snapping spread per spread in the window', () => {
    mockUsePageStrip.mockReturnValue({
      spreads: windowOf([2, 3, 4]),
      center: ref(1),
      at_rest: ref(true)
    })
    const wrapper = PageStrip.mount({
      shallow: true,
      props: {
        pageCount: 8,
        twoPage: false,
        viewportWidth: 400,
        spreadKeys: [0, 10, 20, 30, 40, 50, 60, 70],
        position: 30
      },
      slots: {
        default: slotStub('slot-content', (props) => String(props.pageIndex))
      }
    })

    const spreads = wrapper.spreads
    expect(spreads).toHaveLength(3)
    for (const spread of spreads) {
      expect(spread.classes()).toEqual(expect.arrayContaining(['snap-start', 'snap-always']))
      expect(spread.attributes('style')).toContain('width: 400px')
    }
    expect(SlotProbe.every(wrapper, { block: 'slot-content' }).map((c) => c.text())).toEqual([
      '2',
      '3',
      '4'
    ])
  })

  test('snaps mandatorily, always', () => {
    const wrapper = PageStrip.mount({
      shallow: true,
      props: {
        pageCount: 4,
        twoPage: false,
        viewportWidth: 400,
        spreadKeys: [0, 10, 20, 30],
        position: 0
      }
    })

    expect(wrapper.classes()).toEqual(expect.arrayContaining(['snap-x', 'snap-mandatory']))
  })

  test('exposes at_rest and the composable destination to its parent', async () => {
    const wrapper = mountExposed()
    await nextTick()

    const exposed = SlotProbe.in(wrapper.host, 'host__exposed')
    expect(exposed.attr('data-at-rest')).toBe('true')
    expect(exposed.attr('data-destination')).toBe('10')
  })

  test.each([
    ['loading', false],
    ['settling', false],
    ['ready', true],
    ['turning', true]
  ])('while %s the strip is ready: %s', async (phase, ready) => {
    const wrapper = PageStrip.mount({
      shallow: true,
      props: { pageCount: 4, twoPage: false, viewportWidth: 400, spreadKeys: [0], position: 0 }
    })

    await wrapper.setProps({ phase })

    expect(captured.ready()).toBe(ready)
  })

  test('single-page mode renders one slot per spread', () => {
    const wrapper = PageStrip.mount({
      shallow: true,
      props: {
        pageCount: 4,
        twoPage: false,
        viewportWidth: 400,
        spreadKeys: [0, 10, 20, 30],
        position: 0
      }
    })

    const slots = wrapper.slots
    expect(slots).toHaveLength(1)
  })

  test('two-page mode renders a primary and secondary slot in the same spread', () => {
    const wrapper = PageStrip.mount({
      shallow: true,
      props: { pageCount: 4, twoPage: true, viewportWidth: 900, spreadKeys: [0, 10], position: 0 }
    })

    const slots = wrapper.slots
    expect(slots).toHaveLength(2)
  })

  test('forwards pageIndex and primary through the default slot', () => {
    const wrapper = PageStrip.mount({
      shallow: true,
      props: { pageCount: 4, twoPage: true, viewportWidth: 900, spreadKeys: [0, 10], position: 0 },
      slots: {
        default: (props) =>
          h('div', {
            'data-testid': 'slot-content',
            'data-page-index': props.pageIndex,
            'data-primary': String(props.primary)
          })
      }
    })

    const content = SlotProbe.every(wrapper, { block: 'slot-content' })
    expect(content.map((c) => c.attr('data-page-index'))).toEqual(['0', '1'])
    expect(content.map((c) => c.attr('data-primary'))).toEqual(['true', 'false'])
  })

  test('emits turn when the composable calls onTurn', () => {
    const wrapper = PageStrip.mount({
      shallow: true,
      props: {
        pageCount: 4,
        twoPage: false,
        viewportWidth: 400,
        spreadKeys: [0, 10, 20, 30],
        position: 0
      }
    })

    captured.onTurn(20)

    expect(wrapper.emitted('turn')).toEqual([[20]])
  })

  test('passes the spread keys, item_size and position from props to the composable', () => {
    PageStrip.mount({
      shallow: true,
      props: {
        pageCount: 5,
        twoPage: true,
        viewportWidth: 900,
        spreadKeys: [0, 10, 20],
        position: 10
      }
    })

    const options = mockUsePageStrip.mock.calls.at(-1)[0]
    expect(options.spread_keys()).toEqual([0, 10, 20])
    expect(options.item_size()).toBe(900)
    expect(options.position()).toBe(10)
  })
})
