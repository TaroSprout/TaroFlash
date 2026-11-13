import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

vi.mock('@floating-ui/vue', () => ({
  useFloating: vi.fn(() => ({
    placement: { value: 'bottom-start' },
    middlewareData: { value: {} },
    floatingStyles: { value: {} }
  })),
  shift: vi.fn(() => ({})),
  flip: vi.fn(() => ({})),
  autoUpdate: vi.fn(),
  arrow: vi.fn(() => ({})),
  offset: vi.fn(() => ({})),
  hide: vi.fn(() => ({})),
  size: vi.fn(() => ({}))
}))

import DropdownButton from '@/components/ui-kit/dropdown-button/index.vue'

let wrapper

function mountDropdown(props = {}) {
  wrapper = mount(DropdownButton, {
    props: { options: [], triggerOnly: true, ...props },
    global: { plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })] },
    attachTo: document.body
  })

  return wrapper
}

const trigger = () => wrapper.get('[data-testid="dropdown-button__button"]')

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('DropdownButton — triggerLabel', () => {
  test('sets the trigger-only button aria-label from triggerLabel', () => {
    mountDropdown({ triggerLabel: 'More' })

    expect(trigger().attributes('aria-label')).toBe('More')
  })

  test('renders no aria-label on the trigger when triggerLabel is absent', () => {
    mountDropdown()

    expect(trigger().attributes('aria-label')).toBeUndefined()
    expect('aria-label' in trigger().attributes()).toBe(false)
  })
})
