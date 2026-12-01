import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import SessionToolbar from '@/views/study-session/session-toolbar.vue'
import {
  intent as sessionIntent,
  mockSessionContext,
  sessionDispatch as mockDispatch
} from '@tests/helpers/study-session-context-mock'

const { is_default } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { is_default: ref(true) }
})

const { mockResetToDefaults } = vi.hoisted(() => ({ mockResetToDefaults: vi.fn() }))

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  useInjectedSessionPrefs: () => ({ is_default, resetToDefaults: mockResetToDefaults })
}))

function mountToolbar(variant, { prefs_are_default = true } = {}) {
  mockSessionContext({ chrome: { toolbar_variant: variant } })
  is_default.value = prefs_are_default
  return shallowMount(SessionToolbar, {
    global: { renderStubDefaultSlot: true }
  })
}

function intent(kind) {
  return sessionIntent({ kind })
}

describe('session-toolbar', () => {
  beforeEach(() => {
    mockDispatch.mockClear()
    mockResetToDefaults.mockClear()
  })

  test('variant="rating" renders rating-buttons', () => {
    const wrapper = mountToolbar('rating')
    expect(wrapper.findComponent({ name: 'RatingButtons' }).exists()).toBe(true)
  })

  test('edit footer flip/done dispatch flip and stop-edit', async () => {
    const wrapper = mountToolbar('edit')
    const footer = wrapper.findComponent({ name: 'StudyFlipDoneFooter' })
    await footer.vm.$emit('flip')
    await footer.vm.$emit('done')
    expect(mockDispatch).toHaveBeenNthCalledWith(1, intent('flip'))
    expect(mockDispatch).toHaveBeenNthCalledWith(2, intent('stop-edit'))
  })

  test('variant="edit" renders study-flip-done-footer', () => {
    const wrapper = mountToolbar('edit')
    expect(wrapper.findComponent({ name: 'StudyFlipDoneFooter' }).exists()).toBe(true)
  })

  test('variant="settings-reset" renders the reset button, disabled when prefs are default', () => {
    const wrapper = mountToolbar('settings-reset', { prefs_are_default: true })
    const button = wrapper.find('[data-testid="session-settings__reset"]')
    expect(button.exists()).toBe(true)
    expect(button.attributes('disabled')).toBe('true')
  })

  test('variant="settings-reset" enables the reset button when prefs differ from default', () => {
    const wrapper = mountToolbar('settings-reset', { prefs_are_default: false })
    const button = wrapper.find('[data-testid="session-settings__reset"]')
    expect(button.attributes('disabled')).toBe('false')
  })

  test('variant="summary-edit" renders study-flip-done-footer', () => {
    const wrapper = mountToolbar('summary-edit')
    expect(wrapper.findComponent({ name: 'StudyFlipDoneFooter' }).exists()).toBe(true)
  })

  test('summary-edit footer flip/done dispatch flip and stop-edit', async () => {
    const wrapper = mountToolbar('summary-edit')
    const footer = wrapper.findComponent({ name: 'StudyFlipDoneFooter' })
    await footer.vm.$emit('flip')
    await footer.vm.$emit('done')
    expect(mockDispatch).toHaveBeenNthCalledWith(1, intent('flip'))
    expect(mockDispatch).toHaveBeenNthCalledWith(2, intent('stop-edit'))
  })

  test('variant="bulk" renders summary-bulk-actions-bar', () => {
    const wrapper = mountToolbar('bulk')
    expect(wrapper.findComponent({ name: 'SummaryBulkActionsBar' }).exists()).toBe(true)
  })

  test('variant="category-close" renders its own close button', () => {
    const wrapper = mountToolbar('category-close')
    expect(wrapper.find('[data-testid="session-summary-category__close"]').exists()).toBe(true)
  })

  test('variant="rating" renders none of the page-specific buttons', () => {
    const wrapper = mountToolbar('rating')
    expect(wrapper.find('[data-testid="session-summary__close"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-summary-category__close"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-settings__reset"]').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'StudyFlipDoneFooter' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'SummaryBulkActionsBar' }).exists()).toBe(false)
  })

  test('variant="summary-close" renders the summary close button', () => {
    const wrapper = mountToolbar('summary-close')
    expect(wrapper.find('[data-testid="session-summary__close"]').exists()).toBe(true)
  })

  test('reset button press resets prefs to defaults', async () => {
    const wrapper = mountToolbar('settings-reset', { prefs_are_default: false })
    await wrapper.find('[data-testid="session-settings__reset"]').trigger('press')
    expect(mockResetToDefaults).toHaveBeenCalledTimes(1)
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('category-close button press dispatches exit', async () => {
    const wrapper = mountToolbar('category-close')
    await wrapper.find('[data-testid="session-summary-category__close"]').trigger('press')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('exit'))
  })

  test('summary-close button press dispatches exit', async () => {
    const wrapper = mountToolbar('summary-close')
    await wrapper.find('[data-testid="session-summary__close"]').trigger('press')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('exit'))
  })
})
