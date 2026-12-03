import { describe, test, expect } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const SectionHeaderStub = defineComponent({
  name: 'SectionHeader',
  props: ['eyebrow', 'heading', 'subtitle'],
  setup(props) {
    return () => h('div', { 'data-testid': 'section-header' }, props.heading)
  }
})

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup(props) {
    return () => h('span', { 'data-testid': 'ui-icon', 'data-src': props.src })
  }
})

const UiOptionsPanelStub = defineComponent({
  name: 'UiOptionsPanel',
  props: ['entries', 'interactive'],
  inheritAttrs: false,
  setup(props, { slots, attrs }) {
    return () =>
      h(
        'div',
        { ...attrs },
        props.entries.map((entry) =>
          h(
            'div',
            {
              key: entry.value,
              'data-testid': 'options-panel__card',
              'data-value': entry.value
            },
            [slots.leading?.({ entry }), h('span', entry.label), slots.trailing?.({ entry })]
          )
        )
      )
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SectionRoadmap } from '@tests/support/views/welcome/sections/section-roadmap/section-roadmap'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const options = {
  shallow: true,
  global: {
    stubs: {
      SectionHeader: SectionHeaderStub,
      UiIcon: UiIconStub,
      UiOptionsPanel: UiOptionsPanelStub
    }
  }
}

// The roadmap items defined in the source
const ROADMAP_KEYS = [
  'build-study-decks',
  'dark-mode',
  'mobile-support',
  'import-export',
  'card-audio',
  'community',
  'challenges',
  'collect-rewards',
  'paperclips-shop'
]

const DONE_KEY = 'build-study-decks'
const UPCOMING_KEY = 'card-audio'
const IMPORT_EXPORT_KEY = 'import-export'

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SectionRoadmap', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the roadmap section container', () => {
    const roadmap = SectionRoadmap.mount(options)
    expect(roadmap.exists).toBe(true)
  })

  test('the section carries data-palette="success"', () => {
    const roadmap = SectionRoadmap.mount(options)
    expect(roadmap.attr('data-palette')).toBe('success')
  })

  test('renders the section header', () => {
    const roadmap = SectionRoadmap.mount(options)
    expect(SlotProbe.in(roadmap, 'section-header').exists).toBe(true)
  })

  test('renders the roadmap list inside an options-panel', () => {
    const roadmap = SectionRoadmap.mount(options)
    expect(roadmap.list.root.exists()).toBe(true)
  })

  test('passes interactive=false so the roadmap list is purely informational', () => {
    const roadmap = SectionRoadmap.mount(options)
    const panel = roadmap.options_panel
    expect(panel.props('interactive')).toBe(false)
  })

  test('stamps the constant data-station="panel"', () => {
    const roadmap = SectionRoadmap.mount(options)
    expect(roadmap.panel.attributes('data-station')).toBe('panel')
  })

  // ── Item count ────────────────────────────────────────────────────────────

  test('renders 9 roadmap items', () => {
    const roadmap = SectionRoadmap.mount(options)
    const items = roadmap.list.cards
    expect(items).toHaveLength(9)
  })

  test('renders each item by key', () => {
    const roadmap = SectionRoadmap.mount(options)
    for (const key of ROADMAP_KEYS) {
      expect(roadmap.list.card(key).exists()).toBe(true)
    }
  })

  // ── Done item ─────────────────────────────────────────────────────────────

  test('done item shows the done-label text', () => {
    const roadmap = SectionRoadmap.mount(options)
    const doneItem = roadmap.list.card(DONE_KEY)
    expect(doneItem.text()).toContain('Done')
  })

  test('done item does not show the upcoming-label text', () => {
    const roadmap = SectionRoadmap.mount(options)
    const doneItem = roadmap.list.card(DONE_KEY)
    expect(doneItem.text()).not.toContain('Upcoming')
  })

  test('done item renders a check icon', () => {
    const roadmap = SectionRoadmap.mount(options)
    const doneItem = roadmap.list.card(DONE_KEY)
    const icon = SlotProbe.in(doneItem, 'ui-icon').root
    expect(icon.exists()).toBe(true)
    expect(icon.attributes('data-src')).toBe('check')
  })

  // ── Upcoming item ─────────────────────────────────────────────────────────

  test('upcoming item shows the upcoming-label text', () => {
    const roadmap = SectionRoadmap.mount(options)
    const upcomingItem = roadmap.list.card(UPCOMING_KEY)
    expect(upcomingItem.text()).toContain('Upcoming')
  })

  test('upcoming item does not show the done-label text', () => {
    const roadmap = SectionRoadmap.mount(options)
    const upcomingItem = roadmap.list.card(UPCOMING_KEY)
    expect(upcomingItem.text()).not.toContain('Done')
  })

  test('upcoming item does not render a check icon', () => {
    const roadmap = SectionRoadmap.mount(options)
    const upcomingItem = roadmap.list.card(UPCOMING_KEY)
    expect(SlotProbe.in(upcomingItem, 'ui-icon').root.exists()).toBe(false)
  })

  // ── Import/export shipped ─────────────────────────────────────────────────

  test('import-export item shows the done-label text, not upcoming-label', () => {
    const roadmap = SectionRoadmap.mount(options)
    const importExportItem = roadmap.list.card(IMPORT_EXPORT_KEY)
    expect(importExportItem.text()).toContain('Done')
    expect(importExportItem.text()).not.toContain('Upcoming')
  })

  test('import-export item renders a check icon', () => {
    const roadmap = SectionRoadmap.mount(options)
    const importExportItem = roadmap.list.card(IMPORT_EXPORT_KEY)
    const icon = SlotProbe.in(importExportItem, 'ui-icon').root
    expect(icon.exists()).toBe(true)
    expect(icon.attributes('data-src')).toBe('check')
  })
})
