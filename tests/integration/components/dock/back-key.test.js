import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'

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

vi.mock('vue-router', () => ({
  useRouter: () => ({
    go: mockGo,
    push: mockPush,
    options: { history: { state: mockHistoryState } }
  })
}))

import BackKey from '@/components/dock/back-key.vue'

let wrapper

function mountKey(look) {
  wrapper = mount(BackKey, { props: { look }, attachTo: document.body })
  return wrapper
}

const button = () => wrapper.get('[data-testid="ui-kit-button"]')
const label = () => wrapper.find('[data-testid="ui-kit-button__label"]')

beforeEach(() => {
  mockHistoryState.back = '/previous'
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.clearAllMocks()
})

describe('BackKey — behaviour', () => {
  test('goes to the dashboard when there is no history behind it', async () => {
    mockHistoryState.back = null
    mountKey('solid')

    await button().trigger('click')

    expect(mockPush).toHaveBeenCalledExactlyOnceWith({ name: 'dashboard' })
    expect(mockGo).not.toHaveBeenCalled()
  })

  test.each(['faceless', 'solid'])('the %s look plays a sound when pressed', async (look) => {
    mountKey(look)

    await button().trigger('click')

    expect(mockEmitSfx).toHaveBeenCalled()
  })

  test.each(['faceless', 'solid'])('the %s look goes back when pressed', async (look) => {
    mountKey(look)

    await button().trigger('click')

    expect(mockGo).toHaveBeenCalledExactlyOnceWith(-1)
  })
})

describe('BackKey — looks', () => {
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

  test.each(['faceless', 'solid'])('%s is icon-only with no label', (look) => {
    mountKey(look)

    expect(label().exists()).toBe(false)
  })
})
