import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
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

import DeckHero from '@/views/deck/deck-hero/index.vue'
import { computedStyleOf } from '@tests/helpers/computed-style'
import { testidEl } from '@tests/helpers/testid-el'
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
  wrapper = mount(DeckHero, {
    props: { deck: { id: 1, title: 'd', description: 'a description', card_count: 10 } },
    attachTo: column,
    global: {
      stubs: {
        DeckThumbnail: DeckThumbnailStub,
        Actions: ActionsStub,
        UiButton: true,
        BulkActions: true,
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
    const style = computedStyleOf(wrapper, 'deck-hero')
    expect(style.flexDirection).toBe('column')
    expect(style.alignItems).toBe('center')
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(parseFloat(style.rowGap)).toBe(unit * 3)
  })

  test.each(STACKED_MODES)('%s renders the cover at card-w-md width', (mode) => {
    mountHero(mode)
    expect(computedStyleOf(wrapper, 'deck-thumbnail-stub').width).toBe('260px')
  })

  test.each(STACKED_MODES)('%s centres the details and description', (mode) => {
    mountHero(mode)
    expect(computedStyleOf(wrapper, 'deck-hero__details').alignItems).toBe('center')
    expect(computedStyleOf(wrapper, 'overview-panel__description').textAlign).toBe('center')
  })

  test.each(STACKED_MODES)('%s makes the action row wider than the cover', (mode) => {
    mountHero(mode, SIDEBAR_WIDTH - 1)
    const unit = parseFloat(computedStyleOf(wrapper, 'deck-hero').getPropertyValue('--spacing'))
    const row_width = testidEl(wrapper, 'deck-hero__details-wrap').element.getBoundingClientRect()
      .width
    const cover_width = testidEl(wrapper, 'deck-thumbnail-stub').element.getBoundingClientRect()
      .width

    expect(row_width).toBeCloseTo(unit * 95, 0)
    expect(row_width).toBeGreaterThan(cover_width)
  })

  test.each(STACKED_MODES)('%s caps the action row at the available width', (mode) => {
    mountHero(mode)
    const unit = parseFloat(computedStyleOf(wrapper, 'deck-hero').getPropertyValue('--spacing'))
    const narrow = unit * 95 - 40
    host.style.width = `${narrow}px`
    const row_width = testidEl(wrapper, 'deck-hero__details-wrap').element.getBoundingClientRect()
      .width

    expect(row_width).toBeCloseTo(narrow, 0)
  })

  test('side-dock renders every hero section the same as bottom-dock', () => {
    const ids = [
      'deck-hero',
      'deck-hero__details-wrap',
      'deck-thumbnail-stub',
      'deck-hero__details'
    ]
    const read = (mode) => {
      mountHero(mode)
      const result = ids.map((id) => {
        const s = computedStyleOf(wrapper, id)
        return [s.flexDirection, s.alignItems, s.width, s.maxWidth, s.minWidth, s.rowGap, s.flex]
      })
      unmountHero()
      return result
    }
    expect(read('side-dock')).toEqual(read('bottom-dock'))
  })

  test('desktop below content-msm stacks the hero as a centred column', () => {
    mountHero('desktop', SIDEBAR_WIDTH - 1)
    const style = computedStyleOf(wrapper, 'deck-hero')
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(style.flexDirection).toBe('column')
    expect(style.alignItems).toBe('center')
    expect(parseFloat(style.rowGap)).toBe(unit * 3)
    expect(computedStyleOf(wrapper, 'deck-hero__details').alignItems).toBe('center')
    expect(computedStyleOf(wrapper, 'overview-panel__description').textAlign).toBe('center')
  })

  test.each(['desktop', 'side-dock', 'bottom-dock'])(
    '%s at content-msm keeps the left-aligned column',
    (mode) => {
      mountHero(mode, SIDEBAR_WIDTH)
      const style = computedStyleOf(wrapper, 'deck-hero')
      const unit = parseFloat(style.getPropertyValue('--spacing'))
      expect(style.flexDirection).toBe('column')
      expect(style.alignItems).toBe('flex-start')
      expect(parseFloat(style.rowGap)).toBe(unit * 6)
      expect(computedStyleOf(wrapper, 'deck-hero__details').alignItems).toBe('flex-start')
      expect(computedStyleOf(wrapper, 'overview-panel__description').textAlign).toBe('left')
      expect(computedStyleOf(wrapper, 'deck-thumbnail-stub').width).toBe(
        getComputedStyle(host.firstElementChild).width
      )
    }
  )

  test.each(['desktop', 'side-dock', 'bottom-dock'])(
    '%s at content-msm keeps the action row as wide as the cover',
    (mode) => {
      mountHero(mode, SIDEBAR_WIDTH)
      const row_width = testidEl(wrapper, 'deck-hero__details-wrap').element.getBoundingClientRect()
        .width
      const cover_width = testidEl(wrapper, 'deck-thumbnail-stub').element.getBoundingClientRect()
        .width

      expect(row_width).toBeCloseTo(cover_width, 0)
    }
  )

  test.each(['desktop', 'side-dock', 'bottom-dock'])(
    '%s at content-msm fills a column wider than the cover',
    (mode) => {
      mountHero(mode, SIDEBAR_WIDTH, '320px')
      const column_width = testidEl(
        wrapper,
        'deck-hero'
      ).element.parentElement.getBoundingClientRect().width
      const hero_width = testidEl(wrapper, 'deck-hero').element.getBoundingClientRect().width
      const row_width = testidEl(wrapper, 'deck-hero__details-wrap').element.getBoundingClientRect()
        .width

      expect(column_width).toBe(320)
      expect(hero_width).toBeCloseTo(column_width, 0)
      expect(row_width).toBeCloseTo(column_width, 0)
    }
  )
})
