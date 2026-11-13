import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { setBelowBreakpoint, resetBreakpointMedia } from '../../../helpers/breakpoint-media-mock'

const { mockGo, mockPush, mockHistoryState, mockEmitSfx } = vi.hoisted(() => ({
  mockGo: vi.fn(),
  mockPush: vi.fn(),
  mockHistoryState: { back: '/previous' },
  mockEmitSfx: vi.fn()
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', async () => {
  const m = await import('../../../helpers/breakpoint-media-mock')
  return m.breakpointMediaMockModule
})

vi.mock('vue-router', () => ({
  useRouter: () => ({
    go: mockGo,
    push: mockPush,
    options: { history: { state: mockHistoryState } }
  })
}))

import BackKey from '@/components/dock/back-key.vue'

let wrapper

const backLabel = createI18n({ locale: 'en-us', legacy: false, messages }).global.t(
  'nav-bar.back-button'
)

function mountKey(look) {
  wrapper = mount(BackKey, { props: look ? { look } : {}, attachTo: document.body })
  return wrapper
}

const button = () => wrapper.get('[data-testid="ui-kit-button"]')
const label = () => wrapper.find('[data-testid="ui-kit-button__label"]')

beforeEach(() => {
  mockHistoryState.back = '/previous'
  resetBreakpointMedia()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.clearAllMocks()
})

describe('BackKey — behaviour', () => {
  test('goes back one entry when the router has history behind it', async () => {
    mountKey('solid')

    await button().trigger('click')

    expect(mockGo).toHaveBeenCalledExactlyOnceWith(-1)
    expect(mockPush).not.toHaveBeenCalled()
  })

  test('goes to the dashboard when there is no history behind it', async () => {
    mockHistoryState.back = null
    mountKey('solid')

    await button().trigger('click')

    expect(mockPush).toHaveBeenCalledExactlyOnceWith({ name: 'dashboard' })
    expect(mockGo).not.toHaveBeenCalled()
  })

  test.each(['faceless', 'solid', 'inverted'])(
    'the %s look plays a sound when pressed',
    async (look) => {
      mountKey(look)

      await button().trigger('click')

      expect(mockEmitSfx).toHaveBeenCalled()
    }
  )

  test.each(['faceless', 'solid', 'inverted'])(
    'the %s look goes back when pressed',
    async (look) => {
      mountKey(look)

      await button().trigger('click')

      expect(mockGo).toHaveBeenCalledExactlyOnceWith(-1)
    }
  )
})

describe('BackKey — looks', () => {
  test('defaults to the inverted look', () => {
    mountKey()

    expect(button().classes()).toContain('ui-kit-btn--sm')
  })

  test('faceless is a large ghost icon button', () => {
    mountKey('faceless')

    expect(button().classes()).toContain('ui-kit-btn--ghost')
    expect(button().classes()).toContain('ui-kit-btn--lg')
    expect(button().classes()).toContain('ui-kit-btn--icon-only')
  })

  test('solid is a large neutral icon button', () => {
    mountKey('solid')

    expect(button().classes()).toContain('ui-kit-btn--lg')
    expect(button().classes()).toContain('ui-kit-btn--neutral')
    expect(button().classes()).toContain('ui-kit-btn--icon-only')
  })

  test('inverted is an icon-only small button from the sm breakpoint up', () => {
    mountKey('inverted')

    expect(button().classes()).toContain('ui-kit-btn--sm')
    expect(button().classes()).toContain('ui-kit-btn--icon-only')
    expect(label().exists()).toBe(false)
  })

  test('inverted shows its label below the sm breakpoint', () => {
    setBelowBreakpoint('sm', true)
    mountKey('inverted')

    expect(button().classes()).not.toContain('ui-kit-btn--icon-only')
    expect(label().text()).toBe(backLabel)
  })

  test.each(['faceless', 'solid'])('%s stays icon-only below the sm breakpoint', (look) => {
    setBelowBreakpoint('sm', true)
    mountKey(look)

    expect(label().exists()).toBe(false)
  })
})
