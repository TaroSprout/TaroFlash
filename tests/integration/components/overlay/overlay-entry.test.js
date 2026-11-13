import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, markRaw } from 'vue'
import { createTestingPinia } from '@pinia/testing'

import OverlayEntry from '@/components/overlay/overlay-entry.vue'
import { useOverlayStore } from '@/stores/overlay-stack'
import { useOverlayContext } from '@/composables/overlay/overlay-context'

const EntryComponent = defineComponent({
  name: 'EntryComponent',
  setup() {
    return () => h('div', { 'data-testid': 'entry-content' })
  }
})

function makeEntry(overrides = {}) {
  return {
    id: 'e1',
    component: markRaw(EntryComponent),
    props: {},
    presentation: 'dialog',
    settle: vi.fn(),
    markEntered: vi.fn(),
    ...overrides
  }
}

function mountEntry(props = {}) {
  return mount(OverlayEntry, {
    props: {
      entry: makeEntry(),
      inert: false,
      receded: false,
      requestClose: vi.fn(),
      ...props
    },
    global: { plugins: [createTestingPinia({ createSpy: vi.fn })] }
  })
}

describe('OverlayEntry', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('receded=true stamps data-receded="true" on the rendered surface', () => {
    const wrapper = mountEntry({ receded: true })

    expect(wrapper.find('[data-testid="entry-content"]').attributes('data-receded')).toBe('true')
    wrapper.unmount()
  })

  const DismissComponent = defineComponent({
    name: 'DismissComponent',
    setup() {
      const { dismiss, close, onCloseRequest } = useOverlayContext()
      onCloseRequest(() => false)
      return () =>
        h('div', [
          h('button', { 'data-testid': 'dismiss-bare', onClick: () => dismiss() }, 'bare'),
          h('button', { 'data-testid': 'dismiss-esc', onClick: () => dismiss('esc') }, 'esc'),
          h('button', { 'data-testid': 'close-outcome', onClick: () => close('done') }, 'close')
        ])
    }
  })

  test('dismiss() with no argument requests close for the reason close', async () => {
    const requestClose = vi.fn()
    const entry = makeEntry({ component: markRaw(DismissComponent) })
    const wrapper = mountEntry({ entry, requestClose })

    await wrapper.find('[data-testid="dismiss-bare"]').trigger('click')

    expect(requestClose).toHaveBeenCalledWith(entry, 'close')
    wrapper.unmount()
  })

  test('dismiss(reason) hands that reason to the close pipeline', async () => {
    const requestClose = vi.fn()
    const entry = makeEntry({ component: markRaw(DismissComponent) })
    const wrapper = mountEntry({ entry, requestClose })

    await wrapper.find('[data-testid="dismiss-esc"]').trigger('click')

    expect(requestClose).toHaveBeenCalledWith(entry, 'esc')
    wrapper.unmount()
  })

  test('close(outcome) removes the entry from the store with that outcome', async () => {
    const entry = makeEntry({ component: markRaw(DismissComponent) })
    const wrapper = mountEntry({ entry })
    const store = useOverlayStore()

    await wrapper.find('[data-testid="close-outcome"]').trigger('click')

    expect(store.remove).toHaveBeenCalledWith('e1', 'done')
    wrapper.unmount()
  })

  test('receded=false stamps data-receded="false" on the rendered surface', () => {
    const wrapper = mountEntry({ receded: false })

    expect(wrapper.find('[data-testid="entry-content"]').attributes('data-receded')).toBe('false')
    wrapper.unmount()
  })
})
