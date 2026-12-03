import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { ref: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => {
  const actual = await importOriginal()
  const { shallowRef } = await import('vue')
  layoutAnswer.ref = shallowRef(null)
  return { ...actual, useLayoutContext: () => ({ answer: layoutAnswer.ref }) }
})

const { sidebar } = vi.hoisted(() => ({ sidebar: { ref: null } }))
vi.mock('@/layout-context/column-width', async (importOriginal) => {
  const actual = await importOriginal()
  const { ref, computed } = await import('vue')
  sidebar.ref = ref(false)
  return {
    ...actual,
    useColumnWidth: () => ({
      width: ref(0),
      atLeast: (token) => computed(() => token === '--column-content-msm' && sidebar.ref.value)
    })
  }
})

const DeckThumbnailStub = defineComponent({
  name: 'DeckThumbnail',
  inheritAttrs: false,
  setup() {
    const attrs = useAttrs()
    return () => h('div', { ...attrs, 'data-testid': 'deck-thumbnail-stub' })
  }
})

const ActionsStub = defineComponent({
  name: 'Actions',
  setup: () => slotStub('actions-stub')
})

import { DeckHero } from '@tests/support/views/deck/sections/deck-hero/deck-hero'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { COLUMN_TOKENS } from '@/utils/width-lines'
import { slotStub } from '@tests/helpers/slot-stub'

const SIDEBAR_WIDTH = COLUMN_TOKENS['--column-content-msm']

const STACKED_MODES = ['side-dock', 'bottom-dock']

let host
let wrapper

function mountHero(layout_mode, content_width = 600, column_width) {
  layoutAnswer.ref.value = { layout_mode }
  sidebar.ref.value = content_width >= COLUMN_TOKENS['--column-content-msm']
  host = document.createElement('div')
  host.dataset.layoutMode = layout_mode
  host.dataset.column = 'content'
  host.style.width = `${content_width}px`
  document.body.appendChild(host)
  const column = document.createElement('div')
  column.style.width = sidebar.ref.value ? (column_width ?? 'var(--card-w-md)') : '100%'
  host.appendChild(column)
  wrapper = DeckHero.mount({
    props: { deck: { id: 1, title: 'd', description: 'a description', card_count: 10 } },
    attachTo: column,
    global: {
      stubs: {
        DeckThumbnail: DeckThumbnailStub,
        Actions: ActionsStub,
        UiButton: true,
        ImportPanel: true
      }
    }
  })
}

function unmountHero() {
  wrapper?.unmount()
  host?.remove()
  wrapper = undefined
  host = undefined
}

afterEach(unmountHero)

describe('deck-hero layout', () => {
  test.each(STACKED_MODES)('%s stacks the hero as a centred column', (mode) => {
    mountHero(mode)
    const style = getComputedStyle(wrapper.root.element)
    expect(style.flexDirection).toBe('column')
    expect(style.alignItems).toBe('center')
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(parseFloat(style.rowGap)).toBe(unit * 3)
  })

  test.each(STACKED_MODES)('%s renders the cover at card-w-md width', (mode) => {
    mountHero(mode)
    expect(getComputedStyle(SlotProbe.in(wrapper, 'deck-thumbnail-stub').root.element).width).toBe(
      '260px'
    )
  })

  test.each(STACKED_MODES)('%s centres the details and description', (mode) => {
    mountHero(mode)
    expect(getComputedStyle(wrapper.details.element).alignItems).toBe('center')
    expect(getComputedStyle(wrapper.description.element).textAlign).toBe('center')
  })

  test.each(STACKED_MODES)('%s makes the action row wider than the cover', (mode) => {
    mountHero(mode, SIDEBAR_WIDTH - 1)
    const unit = parseFloat(getComputedStyle(wrapper.root.element).getPropertyValue('--spacing'))
    const row_width = wrapper.details_wrap.element.getBoundingClientRect().width
    const cover_width = SlotProbe.in(
      wrapper,
      'deck-thumbnail-stub'
    ).root.element.getBoundingClientRect().width

    expect(row_width).toBeCloseTo(unit * 95, 0)
    expect(row_width).toBeGreaterThan(cover_width)
  })

  test.each(STACKED_MODES)('%s caps the action row at the available width', (mode) => {
    mountHero(mode)
    const unit = parseFloat(getComputedStyle(wrapper.root.element).getPropertyValue('--spacing'))
    const narrow = unit * 95 - 40
    host.style.width = `${narrow}px`
    const row_width = wrapper.details_wrap.element.getBoundingClientRect().width

    expect(row_width).toBeCloseTo(narrow, 0)
  })

  test('side-dock renders every hero section the same as bottom-dock', () => {
    const nodes = [
      () => wrapper.root,
      () => wrapper.details_wrap,
      () => SlotProbe.in(wrapper, 'deck-thumbnail-stub').root,
      () => wrapper.details
    ]
    const read = (mode) => {
      mountHero(mode)
      const result = nodes.map((node) => {
        const s = getComputedStyle(node().element)
        return [s.flexDirection, s.alignItems, s.width, s.maxWidth, s.minWidth, s.rowGap, s.flex]
      })
      unmountHero()
      return result
    }
    expect(read('side-dock')).toEqual(read('bottom-dock'))
  })

  test.each(['side-dock', 'bottom-dock'])(
    '%s at content-msm keeps the left-aligned column',
    (mode) => {
      mountHero(mode, SIDEBAR_WIDTH)
      const style = getComputedStyle(wrapper.root.element)
      const unit = parseFloat(style.getPropertyValue('--spacing'))
      expect(style.flexDirection).toBe('column')
      expect(style.alignItems).toBe('flex-start')
      expect(parseFloat(style.rowGap)).toBe(unit * 6)
      expect(getComputedStyle(wrapper.details.element).alignItems).toBe('flex-start')
      expect(getComputedStyle(wrapper.description.element).textAlign).toBe('left')
      expect(
        getComputedStyle(SlotProbe.in(wrapper, 'deck-thumbnail-stub').root.element).width
      ).toBe(getComputedStyle(host.firstElementChild).width)
    }
  )

  test.each(['side-dock', 'bottom-dock'])(
    '%s at content-msm keeps the action row as wide as the cover',
    (mode) => {
      mountHero(mode, SIDEBAR_WIDTH)
      const row_width = wrapper.details_wrap.element.getBoundingClientRect().width
      const cover_width = SlotProbe.in(
        wrapper,
        'deck-thumbnail-stub'
      ).root.element.getBoundingClientRect().width

      expect(row_width).toBeCloseTo(cover_width, 0)
    }
  )

  test.each(['side-dock', 'bottom-dock'])(
    '%s at content-msm fills a column wider than the cover',
    (mode) => {
      mountHero(mode, SIDEBAR_WIDTH, '320px')
      const column_width = wrapper.root.element.parentElement.getBoundingClientRect().width
      const hero_width = wrapper.root.element.getBoundingClientRect().width
      const row_width = wrapper.details_wrap.element.getBoundingClientRect().width

      expect(column_width).toBe(320)
      expect(hero_width).toBeCloseTo(column_width, 0)
      expect(row_width).toBeCloseTo(column_width, 0)
    }
  )
})
