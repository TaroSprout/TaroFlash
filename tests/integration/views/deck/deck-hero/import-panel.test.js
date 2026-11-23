import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, ref, useAttrs } from 'vue'

const { sidebar } = vi.hoisted(() => ({ sidebar: { ref: null } }))

vi.mock('@/layout-context/column-width', async (importOriginal) => {
  const { computed, ref } = await import('vue')
  sidebar.ref = ref(true)
  return {
    ...(await importOriginal()),
    useColumnWidth: () => ({
      atLeast: (token) => computed(() => token === '--column-content-msm' && sidebar.ref.value)
    })
  }
})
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
    sidebar.ref.value = true
  })

  test('renders the source panel and destination note when the content reaches content-msm', () => {
    const wrapper = mount()
    expect(wrapper.findComponent({ name: 'SourcePanel' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'DestinationNote' }).exists()).toBe(true)
  })

  test('leaves the source panel to the dock popover below content-msm', () => {
    sidebar.ref.value = false
    const wrapper = mount()
    expect(wrapper.findComponent({ name: 'SourcePanel' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'DestinationNote' }).exists()).toBe(true)
  })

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

  test('the layout select is absent while there are no cards', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(false) }))
    expect(wrapper.find('[data-testid="deck-hero__import-layout"]').exists()).toBe(false)
  })

  test('the layout select shows once cards are loaded', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true) }))
    expect(wrapper.find('[data-testid="deck-hero__import-layout"]').exists()).toBe(true)
  })

  test('orders the layout select, the actions row, then the destination note', () => {
    const wrapper = mount(makeDraft({ has_cards: ref(true) }))
    const children = [...wrapper.get('[data-testid="deck-hero__import-panel"]').element.children]
    const layout = wrapper.get('[data-testid="deck-hero__import-layout"]').element
    const actions = wrapper.get('[data-testid="deck-hero__import-actions"]').element
    const note = wrapper.getComponent({ name: 'DestinationNote' }).element
    expect(children.indexOf(layout)).toBeLessThan(children.indexOf(actions))
    expect(children.indexOf(actions)).toBeLessThan(children.indexOf(note))
  })

  test('the import button and close sit in the same actions row', () => {
    const wrapper = mount()
    const row = wrapper.get('[data-testid="deck-hero__import-actions"]')
    expect(row.find('[data-testid="deck-hero__import-button"]').exists()).toBe(true)
    expect(row.find('[data-testid="deck-hero__import-close"]').exists()).toBe(true)
  })

  test('changing the layout select calls draft.setLayout', async () => {
    const draft = makeDraft({ has_cards: ref(true) })
    const wrapper = mount(draft)
    await wrapper.get('[data-testid="import-layout-option-list"]').trigger('click')
    expect(draft.setLayout).toHaveBeenCalledWith('list')
  })
})
