import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, inject, ref } from 'vue'

const { popover } = vi.hoisted(() => ({ popover: { is_open: null, open: null, close: null } }))

vi.mock('@/components/dock/popovers', async (importOriginal) => ({
  ...(await importOriginal()),
  useDockPopover: () => popover
}))

import PortaledPanel from '@/components/dock/portaled-panel.vue'
import { portaledPanelKey } from '@/components/dock/portaled-panel-key'

const AnchoredPopoverStub = defineComponent({
  name: 'AnchoredPopover',
  props: { name: { type: String, required: true } },
  setup(props, { slots }) {
    return () =>
      h('div', { 'data-testid': 'anchored-stub', 'data-name': props.name }, slots.default?.())
  }
})

const Content = defineComponent({
  setup() {
    const panel = inject(portaledPanelKey)
    return () =>
      h('button', { 'data-testid': 'content-close', onClick: () => panel.close() }, 'close')
  }
})

let wrapper

function mountPanel(name = 'page-settings') {
  wrapper = mount(PortaledPanel, {
    props: { name },
    slots: { default: () => h(Content) },
    global: { stubs: { AnchoredPopover: AnchoredPopoverStub } },
    attachTo: document.body
  })
  return wrapper
}

const panel = () => wrapper.find('[data-testid^="portaled-panel-"]')

describe('PortaledPanel', () => {
  beforeEach(() => {
    popover.is_open = ref(false)
    popover.open = vi.fn()
    popover.close = vi.fn()
  })

  afterEach(() => wrapper?.unmount())

  test('is hidden and inert while its popover is closed', () => {
    mountPanel()

    expect(panel().attributes('hidden')).toBeDefined()
    expect(panel().attributes('inert')).toBeDefined()
  })

  test('is visible and interactive once its popover opens', async () => {
    mountPanel()

    popover.is_open.value = true
    await wrapper.vm.$nextTick()

    expect(panel().attributes('hidden')).toBeUndefined()
    expect(panel().attributes('inert')).toBeUndefined()
  })

  test('keeps its content mounted while closed', () => {
    mountPanel()

    expect(wrapper.find('[data-testid="content-close"]').exists()).toBe(true)
  })

  test('names the panel and the anchored popover after the popover it serves', () => {
    mountPanel('import-sources')

    expect(wrapper.find('[data-testid="portaled-panel-import-sources"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="anchored-stub"]').attributes('data-name')).toBe(
      'import-sources'
    )
  })

  test('provides its content a close that closes the popover', async () => {
    mountPanel()

    await wrapper.find('[data-testid="content-close"]').trigger('click')

    expect(popover.close).toHaveBeenCalledOnce()
  })
})
