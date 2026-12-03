import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { flushPromises } from '@vue/test-utils'
import { userEvent } from 'vite-plus/test/browser'
import { ref } from 'vue'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const { memberState } = vi.hoisted(() => ({ memberState: { email: 'chris@example.com' } }))

vi.mock('@/stores/member', () => ({
  useMemberStore: () => ({
    get email() {
      return memberState.email
    }
  })
}))

const { mockOnAccountAccessClick } = vi.hoisted(() => ({
  mockOnAccountAccessClick: vi.fn()
}))

vi.mock('@/views/settings/use-account-access-click', () => ({
  useAccountAccessClick: () => ({ onAccountAccessClick: mockOnAccountAccessClick })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

import { SettingsAside } from '@tests/support/views/settings/sections/settings-aside/settings-aside'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip'
import { memberEditorKey } from '@/composables/member/editor'
import { settingsCloseKey } from '@/views/settings/layout'

function makeEditor() {
  return {
    settings: { display_name: 'Chris', description: '' },
    cover: { theme: 'green-500', theme_dark: 'green-800', pattern: 'bank-note' },
    is_dirty: ref(false),
    saving: ref(false),
    saveMember: vi.fn().mockResolvedValue(false)
  }
}

function makeWrapper(editor = makeEditor()) {
  const close = vi.fn()
  const wrapper = SettingsAside.mount({
    global: {
      provide: {
        [memberEditorKey]: editor,
        [settingsCloseKey]: close
      },
      mocks: { $t: (k) => k }
    },
    attachTo: document.body
  })
  return { wrapper, close }
}

beforeEach(mountOverlayLayers)

describe('SettingsAside', () => {
  test('renders the aside root', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.root.exists()).toBe(true)
  })

  test('renders the save button', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.save_button.exists()).toBe(true)
  })

  test('renders the member store email in the account-info row', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.account_info.card('email').text()).toContain(memberState.email)
  })

  test('pressing the edit-account button invokes onAccountAccessClick', async () => {
    mockOnAccountAccessClick.mockClear()
    const { wrapper } = makeWrapper()
    await wrapper.edit_account_button.trigger('click')
    expect(mockOnAccountAccessClick).toHaveBeenCalledOnce()
  })

  test('the edit-account button surfaces its label as a tooltip on focus', async () => {
    const { wrapper } = makeWrapper()
    const button = wrapper.edit_account_button
    await userEvent.keyboard('{Tab}')
    button.element.focus()
    await flushPromises()
    const tooltip = Tooltip.shown().root.element
    expect(tooltip?.textContent).toBe('Edit')
  })
})
