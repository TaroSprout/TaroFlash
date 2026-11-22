import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { createRouter, createMemoryHistory } from 'vue-router'
import { page } from 'vite-plus/test/browser/context'
import { motionStoreStub } from '@tests/fixtures/motion'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const { mockEditor } = vi.hoisted(() => ({
  mockEditor: {
    draft: {
      display_name: 'Chris',
      description: 'hi',
      preferences: { accessibility: { left_hand: false } },
      cover_config: { theme: 'green-500', theme_dark: 'green-800', pattern: 'bank-note' }
    },
    email: { value: 'chris@example.com' },
    created_at: { value: '2026-01-01T00:00:00Z' },
    plan: { value: 'pro' },
    is_dirty: { value: false },
    has_name: { value: true },
    name_error: { value: '' },
    saving: { value: false },
    saveMember: vi.fn().mockResolvedValue('success'),
    resetChanges: vi.fn()
  }
}))

vi.mock('@/composables/member/editor', () => ({
  useMemberEditor: () => mockEditor,
  memberEditorKey: Symbol('memberEditor')
}))

vi.mock('@/composables/member/danger-actions', () => ({
  useMemberDangerActions: () => ({ onDeleteAccount: vi.fn(), deleting_account: { value: false } }),
  memberDangerActionsKey: Symbol('memberDangerActions')
}))

vi.mock('@/stores/member', () => ({
  useMemberStore: () => ({ id: 'member-1', email: 'chris@example.com', avatar: undefined })
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

import { createLayoutContext } from '@/layout-context/context'
import { createWebMeasurer } from '@/layout-context/measurers/web'
import SettingsApp from '@/views/settings/index.vue'

const TABLET_SHEET_VIEWPORT = [900, 700]
const RESTING_VIEWPORT = [414, 896]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', component: { render: () => null } }]
})

let wrapper
let measurer

function mountInSheet() {
  const Sheet = defineComponent({
    setup() {
      return () =>
        h('div', { 'data-placement': 'sheet', style: 'display: flex; flex-direction: column' }, [
          h(SettingsApp)
        ])
    }
  })

  return mount(Sheet, {
    attachTo: document.body,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn }), router],
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

function box(testid) {
  return document.querySelector(`[data-testid="${testid}"]`).getBoundingClientRect()
}

afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  measurer?.stop()
  measurer = undefined
  await page.viewport(...RESTING_VIEWPORT)
})

describe('settings window in a sheet-height setting under real layout', () => {
  test('the account info sits below the pinned preview, never behind it', async () => {
    await page.viewport(...TABLET_SHEET_VIEWPORT)
    await vi.waitFor(() => expect(window.innerWidth).toBe(TABLET_SHEET_VIEWPORT[0]))
    measurer = createWebMeasurer()
    createLayoutContext(measurer)

    wrapper = mountInSheet()
    await flushPromises()
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="settings-container"]').dataset.layout).toBe(
        'tablet'
      )
    )
    await flushPromises()

    const root = document.querySelector('[data-testid="settings-container"]')
    expect(getComputedStyle(root).height).not.toBe('')

    const preview = box('settings__pinned-preview')
    const account_info = box('settings-aside__account-info')

    expect(preview.height).toBeGreaterThan(0)
    expect(account_info.height).toBeGreaterThan(0)
    expect(account_info.top).toBeGreaterThanOrEqual(preview.bottom)
  })

  test('the window keeps its designed height in a sheet, whatever the page holds', async () => {
    await page.viewport(...TABLET_SHEET_VIEWPORT)
    await vi.waitFor(() => expect(window.innerWidth).toBe(TABLET_SHEET_VIEWPORT[0]))
    measurer = createWebMeasurer()
    createLayoutContext(measurer)

    wrapper = mountInSheet()
    await flushPromises()
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="settings-container"]').dataset.layout).toBe(
        'tablet'
      )
    )
    await flushPromises()

    const designed_height = 187 * 4

    expect(box('settings-container').height).toBeGreaterThanOrEqual(designed_height)
  })
})
