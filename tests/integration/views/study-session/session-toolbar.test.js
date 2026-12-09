import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { SessionToolbar } from '@tests/support/views/study-session/sections/session-toolbar/session-toolbar.js'
import {
  intent as sessionIntent,
  mockSessionContext,
  sessionDispatch as mockDispatch
} from '@tests/helpers/study-session-context-mock'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

function mountToolbar(variant, { loading = false, can_start = true } = {}) {
  mockSessionContext({ view: { loading, can_start }, chrome: { toolbar_variant: variant } })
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
  })

  test('variant="deal" renders the deal hand button', () => {
    const wrapper = mountToolbar('deal')
    expect(wrapper.deal_hand.exists()).toBe(true)
    expect(wrapper.begin.exists()).toBe(false)
  })

  test('deal hand button press dispatches deal', async () => {
    const wrapper = mountToolbar('deal')
    await wrapper.deal_hand.trigger('press')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('deal'))
  })

  test('deal hand button sounds the deal on every pointer', () => {
    const wrapper = mountToolbar('deal')
    expect(wrapper.deal_hand_button.props('sfx')).toEqual({ press: 'hand.deal' })
  })

  test('variant="begin" renders the begin button in place of deal hand', () => {
    const wrapper = mountToolbar('begin')
    expect(wrapper.begin.exists()).toBe(true)
    expect(wrapper.deal_hand.exists()).toBe(false)
  })

  test('begin button press dispatches start', async () => {
    const wrapper = mountToolbar('begin')
    await wrapper.begin.trigger('press')
    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('start'))
  })

  test('begin button sounds a press on every pointer', () => {
    const wrapper = mountToolbar('begin')
    expect(wrapper.begin_button.props('sfx')).toEqual({ press: 'ui.press' })
  })

  test('begin button is disabled until the session can start', () => {
    const wrapper = mountToolbar('begin', { can_start: false })
    expect(wrapper.begin.attributes('disabled')).toBe('true')
  })

  test('deal hand button is disabled until the session can start', () => {
    const wrapper = mountToolbar('deal', { can_start: false })
    expect(wrapper.deal_hand.attributes('disabled')).toBe('true')
  })

  test('deal hand button shows the loading state while the session loads', () => {
    const wrapper = mountToolbar('deal', { loading: true })
    expect(wrapper.deal_hand.attributes('loading')).toBe('true')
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

  test('variant="none" renders none of the page-specific buttons', () => {
    const wrapper = mountToolbar('none')
    expect(wrapper.deal_hand.exists()).toBe(false)
    expect(wrapper.begin.exists()).toBe(false)
    expect(wrapper.summary_close.exists()).toBe(false)
    expect(wrapper.category_close.exists()).toBe(false)
    expect(wrapper.flip_done_footer.exists()).toBe(false)
    expect(wrapper.bulk_actions_bar.exists()).toBe(false)
  })

  test('variant="summary-close" renders the summary close button', () => {
    const wrapper = mountToolbar('summary-close')
    expect(wrapper.summary_close.exists()).toBe(true)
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
