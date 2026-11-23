import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { attachHost } from '@tests/helpers/mount-in-host'
import { computedStyleOf } from '@tests/helpers/computed-style'
import CardGridEmpty from '@/views/deck/card-grid/empty-state.vue'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'

const { layoutAnswer } = vi.hoisted(() => ({
  layoutAnswer: { value: { layout_mode: 'side-dock' } }
}))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

const SkeletonStub = defineComponent({
  name: 'CardGridSkeleton',
  setup: () => () => h('div', { 'data-testid': 'card-grid-skeleton-stub' })
})

const DropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  setup: () => () => h('div', { 'data-testid': 'ui-dropdown-button-stub' })
})

const CONTENT_MXL = 1024

let attached_host

function mountInContentColumn(width) {
  attached_host = attachHost({
    host_style: `width: ${width}px`,
    host_data: { layoutMode: 'side-dock', column: 'content' }
  })

  return mount(CardGridEmpty, {
    attachTo: attached_host,
    global: {
      provide: {
        [cardEditorKey]: { newCard: vi.fn() },
        [mobileCardEditorKey]: { openNewCard: vi.fn() }
      },
      stubs: { CardGridSkeleton: SkeletonStub, UiDropdownButton: DropdownButtonStub }
    }
  })
}

afterEach(() => {
  attached_host?.remove()
  attached_host = undefined
})

describe('CardGridEmpty overlay (card-grid/empty-state.vue)', () => {
  test('side-dock at content-mxl fills the wrapper with no vertical padding', () => {
    const wrapper = mountInContentColumn(CONTENT_MXL)
    const overlay = computedStyleOf(wrapper, 'card-grid-empty__overlay')

    expect(overlay.position).toBe('absolute')
    expect(overlay.paddingTop).toBe('0px')
    expect(overlay.paddingBottom).toBe('0px')
  })

  test('side-dock one pixel below content-mxl keeps the overlay in normal flow', () => {
    const wrapper = mountInContentColumn(CONTENT_MXL - 1)
    const overlay = computedStyleOf(wrapper, 'card-grid-empty__overlay')

    expect(overlay.position).not.toBe('absolute')
    expect(overlay.paddingTop).not.toBe('0px')
    expect(overlay.paddingBottom).not.toBe('0px')
  })
})
