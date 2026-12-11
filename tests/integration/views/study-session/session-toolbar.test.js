import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { SessionToolbar } from '@tests/support/views/study-session/sections/session-toolbar/session-toolbar.js'
import { screenOf } from '@/views/study-session/machine/session-screen'
import {
  intent as sessionIntent,
  mockSessionContext,
  sessionDispatch as mockDispatch
} from '@tests/helpers/study-session-context-mock'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })

const POSITIONS = {
  deal: study('cover'),
  begin: study('hand'),
  none: study('studying'),
  'studying edit': study('studying', { kind: 'edit', card_id: 1 }),
  payout: { phase: 'summary' }
}

function mountToolbar(name, { loading = false, can_start = true, can_deal = can_start } = {}) {
  const chrome_screen = screenOf(POSITIONS[name])

  mockSessionContext({ view: { loading, can_start, can_deal }, chrome: { chrome_screen } })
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

  test('deal renders the deal hand button', () => {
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

  test('begin renders the begin button in place of deal hand', () => {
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

  test('deal hand button is disabled until the session can deal', () => {
    const wrapper = mountToolbar('deal', { can_start: true, can_deal: false })
    expect(wrapper.deal_hand.attributes('disabled')).toBe('true')
  })

  test('deal hand button shows the loading state while the session loads', () => {
    const wrapper = mountToolbar('deal', { loading: true })
    expect(wrapper.deal_hand.attributes('loading')).toBe('true')
  })

  test('studying edit renders the flip/done footer, dispatching flip and stop-edit', async () => {
    const wrapper = mountToolbar('studying edit')
    const footer = wrapper.flip_done_footer
    await footer.vm.$emit('flip')
    await footer.vm.$emit('done')
    expect(mockDispatch).toHaveBeenNthCalledWith(1, intent('flip'))
    expect(mockDispatch).toHaveBeenNthCalledWith(2, intent('stop-edit'))
  })

  test.each(['none', 'payout'])('%s renders none of the page-specific buttons', (name) => {
    const wrapper = mountToolbar(name)
    expect(wrapper.deal_hand.exists()).toBe(false)
    expect(wrapper.begin.exists()).toBe(false)
    expect(wrapper.flip_done_footer.exists()).toBe(false)
  })
})
