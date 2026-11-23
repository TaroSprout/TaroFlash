import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, ref, useAttrs } from 'vue'

const { layoutMode } = vi.hoisted(() => ({ layoutMode: { value: 'desktop' } }))

vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: { value: { layout_mode: layoutMode.value } } })
}))
const UiDropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  inheritAttrs: false,
  props: { options: { type: Array, default: () => [] } },
  emits: ['select'],
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'div',
        attrs,
        props.options.map((option) =>
          h('button', {
            key: option.value,
            'data-testid': `import-layout-option-${option.value}`,
            onClick: () => emit('select', option)
          })
        )
      )
  }
})

import ImportPanel from '@/views/deck/deck-hero/import-panel.vue'
import { cardImportKey } from '@/views/deck/composables/card-import'

const DRAFT_ACTIONS = ['commit', 'dismiss', 'setLayout']
const DRAFT_STATE = { importing: false, has_cards: false, cards: [], layout: 'grid' }

function makeDraft(overrides = {}) {
  const draft = {}
  for (const name of DRAFT_ACTIONS) draft[name] = vi.fn()
  for (const [key, value] of Object.entries(DRAFT_STATE)) draft[key] = ref(value)
  return Object.assign(draft, overrides)
}

function mount(draft = makeDraft()) {
  return shallowMount(ImportPanel, {
    global: {
      provide: { [cardImportKey]: draft },
      renderStubDefaultSlot: true,
      stubs: {
        UiButton: false,
        UiTooltip: false,
        UiSelectMenu: false,
        UiDropdownButton: UiDropdownButtonStub
      }
    }
  })
}

const importButton = (wrapper) => wrapper.get('[data-testid="deck-hero__import-button"]')
const closeButton = (wrapper) => wrapper.get('[data-testid="deck-hero__import-close"]')
const layoutSelect = (wrapper) => wrapper.get('[data-testid="deck-hero__import-layout"]')

describe('deck-hero/import-panel', () => {
  beforeEach(() => {
    layoutMode.value = 'desktop'
  })

  test('renders the source panel and destination note on desktop', () => {
    const wrapper = mount()
    expect(wrapper.findComponent({ name: 'SourcePanel' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'DestinationNote' }).exists()).toBe(true)
  })

  test.each(['side-dock', 'bottom-dock'])(
    'leaves the source panel to the dock popover in %s',
    (layout_mode) => {
      layoutMode.value = layout_mode
      const wrapper = mount()
      expect(wrapper.findComponent({ name: 'SourcePanel' }).exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'DestinationNote' }).exists()).toBe(true)
    }
  )

  test('the import button is disabled with no cards loaded', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(false) }))
    expect(importButton(wrapper).attributes('aria-disabled')).toBe('true')
  })

  test('the import button is disabled while importing', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true), importing: ref(true) }))
    expect(importButton(wrapper).attributes('aria-disabled')).toBe('true')
  })

  test('the import button is enabled with cards loaded and not importing', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true), importing: ref(false) }))
    expect(importButton(wrapper).attributes('aria-disabled')).toBeUndefined()
  })

  test('clicking the import button calls draft.commit', async () => {
    const draft = makeDraft({ has_cards: ref(true) })
    const wrapper = mount(draft)
    await importButton(wrapper).trigger('click')
    expect(draft.commit).toHaveBeenCalledOnce()
  })

  test('clicking close calls draft.dismiss', async () => {
    const draft = makeDraft()
    const wrapper = mount(draft)
    await closeButton(wrapper).trigger('click')
    expect(draft.dismiss).toHaveBeenCalledOnce()
  })

  test('the layout select is disabled while there are no cards', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(false) }))
    expect(layoutSelect(wrapper).attributes('disabled')).toBe('true')
  })

  test('the layout select is enabled once cards are loaded', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true) }))
    expect(layoutSelect(wrapper).attributes('disabled')).toBe('false')
  })

  test('changing the layout select calls draft.setLayout', async () => {
    const draft = makeDraft({ has_cards: ref(true) })
    const wrapper = mount(draft)
    await wrapper.get('[data-testid="import-layout-option-list"]').trigger('click')
    expect(draft.setLayout).toHaveBeenCalledWith('list')
  })
})
