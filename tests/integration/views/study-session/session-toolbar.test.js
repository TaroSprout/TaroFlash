import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { SessionToolbar } from '@tests/support/views/study-session/sections/session-toolbar/session-toolbar.js'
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

function mountToolbar(
  variant,
  { prefs_are_default = true, loading = false, can_start = !loading } = {}
) {
  mockSessionContext({ view: { loading, can_start }, chrome: { toolbar_variant: variant } })
  is_default.value = prefs_are_default
  return SessionToolbar.mount({
    shallow: true,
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

  test('variant="start" renders the start button, and its press dispatches start', async () => {
    const wrapper = mountToolbar('start')

    await wrapper.start.trigger('press')

    expect(wrapper.start.attributes('disabled')).toBe('false')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('start'))
  })

  test.each([
    ['while loading', { loading: true }, 'true'],
    ['when the session cannot start', { can_start: false }, 'false']
  ])('the start button is disabled %s, spinning=%s', (_name, state, loading) => {
    const start = mountToolbar('start', state).start

    expect(start.attributes('disabled')).toBe('true')
    expect(start.attributes('loading')).toBe(loading)
  })

  test('variant="rating" renders rating-buttons', () => {
    const wrapper = mountToolbar('rating')
    expect(wrapper.rating_buttons.exists()).toBe(true)
  })

  test('edit footer flip/done dispatch flip and stop-edit', async () => {
    const wrapper = mountToolbar('edit')
    const footer = wrapper.flip_done_footer
    await footer.vm.$emit('flip')
    await footer.vm.$emit('done')
    expect(mockDispatch).toHaveBeenNthCalledWith(1, intent('flip'))
    expect(mockDispatch).toHaveBeenNthCalledWith(2, intent('stop-edit'))
  })

  test('variant="edit" renders study-flip-done-footer', () => {
    const wrapper = mountToolbar('edit')
    expect(wrapper.flip_done_footer.exists()).toBe(true)
  })

  test('variant="settings-reset" renders the reset button, disabled when prefs are default', () => {
    const wrapper = mountToolbar('settings-reset', { prefs_are_default: true })
    const button = wrapper.settings_reset
    expect(button.exists()).toBe(true)
    expect(button.attributes('disabled')).toBe('true')
  })

  test('variant="settings-reset" enables the reset button when prefs differ from default', () => {
    const wrapper = mountToolbar('settings-reset', { prefs_are_default: false })
    const button = wrapper.settings_reset
    expect(button.attributes('disabled')).toBe('false')
  })

  test('variant="summary-edit" renders study-flip-done-footer', () => {
    const wrapper = mountToolbar('summary-edit')
    expect(wrapper.flip_done_footer.exists()).toBe(true)
  })

  test('summary-edit footer flip/done dispatch flip and stop-edit', async () => {
    const wrapper = mountToolbar('summary-edit')
    const footer = wrapper.flip_done_footer
    await footer.vm.$emit('flip')
    await footer.vm.$emit('done')
    expect(mockDispatch).toHaveBeenNthCalledWith(1, intent('flip'))
    expect(mockDispatch).toHaveBeenNthCalledWith(2, intent('stop-edit'))
  })

  test('variant="bulk" renders summary-bulk-actions-bar', () => {
    const wrapper = mountToolbar('bulk')
    expect(wrapper.bulk_actions_bar.exists()).toBe(true)
  })

  test('variant="category-close" renders its own close button', () => {
    const wrapper = mountToolbar('category-close')
    expect(wrapper.category_close.exists()).toBe(true)
  })

  test('variant="rating" renders none of the page-specific buttons', () => {
    const wrapper = mountToolbar('rating')
    expect(wrapper.summary_close.exists()).toBe(false)
    expect(wrapper.category_close.exists()).toBe(false)
    expect(wrapper.settings_reset.exists()).toBe(false)
    expect(wrapper.flip_done_footer.exists()).toBe(false)
    expect(wrapper.bulk_actions_bar.exists()).toBe(false)
    expect(wrapper.start.exists()).toBe(false)
  })

  test('variant="summary-close" renders the summary close button', () => {
    const wrapper = mountToolbar('summary-close')
    expect(wrapper.summary_close.exists()).toBe(true)
  })

  test('reset button press resets prefs to defaults', async () => {
    const wrapper = mountToolbar('settings-reset', { prefs_are_default: false })
    await wrapper.settings_reset.trigger('press')
    expect(mockResetToDefaults).toHaveBeenCalledTimes(1)
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('category-close button press dispatches exit', async () => {
    const wrapper = mountToolbar('category-close')
    await wrapper.category_close.trigger('press')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('exit'))
  })

  test('summary-close button press dispatches exit', async () => {
    const wrapper = mountToolbar('summary-close')
    await wrapper.summary_close.trigger('press')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('exit'))
  })
})
