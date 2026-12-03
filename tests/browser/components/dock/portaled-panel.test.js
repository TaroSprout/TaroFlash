import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, inject, ref, shallowRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { PortaledPanel as PortaledPanelSection } from '@tests/support/components/dock/portaled-panel/portaled-panel'

const { answer, geometry } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef(null), geometry: shallowRef(null) }
})

import { animationFrom } from '@tests/helpers/motion-animation'
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer }),
  useDockGeometry: () => ({ geometry, previous: shallowRef(null) })
}))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

vi.mock('@/utils/animations/popover', async (importOriginal) => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    ...(await importOriginal()),
    popoverPopIn: vi.fn(() => completingAnimation()),
    popoverPopOut: vi.fn(() => completingAnimation())
  }
})

import PortaledPanel from '@/components/dock/portaled-panel.vue'
import { portaledPanelKey } from '@/composables/dock/portaled-panel-key'
import { popoverPopOut } from '@/utils/animations/popover'
import { openDockPopover, useDockKeyNames } from '@/composables/dock/popovers'
import { useOverlayStore } from '@/overlay/stack'

let wrapper
let pinia
let key
const content = { close: null, bump: null, count: null }

const Content = defineComponent({
  setup() {
    const panel = inject(portaledPanelKey)
    const count = ref(0)
    return () =>
      h('div', [
        h('button', { ref: (el) => (content.close = el), onClick: () => panel.close() }, 'close'),
        h('button', { ref: (el) => (content.bump = el), onClick: () => count.value++ }, 'bump'),
        h('span', { ref: (el) => (content.count = el) }, String(count.value))
      ])
  }
})

const Keys = defineComponent({
  setup() {
    useDockKeyNames(() => ['page-settings'], shallowRef(key))
    return () => null
  }
})

const Host = defineComponent({
  setup() {
    return () => [
      h(Keys),
      h(PortaledPanel, { name: 'page-settings' }, { default: () => h(Content) })
    ]
  }
})

const panel = () => PortaledPanelSection.named('page-settings').root.element
const count = () => content.count

async function click(node) {
  content[node].click()
  await flushPromises()
}

async function openPanel() {
  openDockPopover('page-settings', key)
  await flushPromises()
}

function holdPopOut() {
  let finish
  popoverPopOut.mockReturnValueOnce(animationFrom(new Promise((resolve) => (finish = resolve))))
  return () => finish()
}

beforeEach(async () => {
  pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  mountOverlayLayers()
  setKeyboardOpen(false)
  answer.value = { layout_mode: 'bottom-dock' }
  key = document.createElement('button')
  document.body.appendChild(key)
  wrapper = mount(Host, {
    global: { plugins: [pinia], stubs: { transition: false } },
    attachTo: document.body
  })
  await flushPromises()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  key.remove()
  removeOverlayLayers()
  vi.clearAllMocks()
})

describe('PortaledPanel with the real AnchoredPopover', () => {
  test('is hidden and inert while its popover is closed', () => {
    expect(panel().hasAttribute('hidden')).toBe(true)
    expect(panel().hasAttribute('inert')).toBe(true)
  })

  test('is visible and interactive once its popover opens', async () => {
    await openPanel()

    expect(panel().hasAttribute('hidden')).toBe(false)
    expect(panel().hasAttribute('inert')).toBe(false)
  })

  test('keeps its content mounted, with its state, across a close and reopen', async () => {
    await openPanel()
    await click('bump')
    expect(count().textContent).toBe('1')

    await click('close')
    expect(count()).not.toBeNull()

    await openPanel()
    expect(count().textContent).toBe('1')
  })

  test('goes inert immediately on close but only hides after the close animation', async () => {
    const finish = holdPopOut()
    await openPanel()

    await click('close')
    expect(panel().hasAttribute('inert')).toBe(true)
    expect(panel().hasAttribute('hidden')).toBe(false)

    finish()
    await flushPromises()
    expect(panel().hasAttribute('hidden')).toBe(true)
  })

  test('stays visible when the popover reopens before the close animation ends', async () => {
    const finish = holdPopOut()
    await openPanel()
    await click('close')

    await openPanel()
    finish()
    await flushPromises()

    expect(panel().hasAttribute('hidden')).toBe(false)
    expect(panel().hasAttribute('inert')).toBe(false)
  })

  test('hands its content a close that closes the popover', async () => {
    await openPanel()
    expect(useOverlayStore().layers).toHaveLength(1)

    await click('close')

    expect(useOverlayStore().layers).toHaveLength(0)
  })
})
