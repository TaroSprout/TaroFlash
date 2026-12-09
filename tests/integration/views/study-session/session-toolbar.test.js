import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { SessionToolbar } from '@tests/support/views/study-session/sections/session-toolbar/session-toolbar.js'
import { screenOf } from '@/views/study-session/session-screen'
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
const summary = (view) => ({ phase: 'summary', view })
const category = (mode) => summary({ kind: 'category', category: 'new', mode })

const POSITIONS = {
  deal: study('cover'),
  begin: study('hand'),
  none: study('studying'),
  'studying edit': study('studying', { kind: 'edit', card_id: 1 }),
  'summary edit': category({ kind: 'editing', card_id: 1, side: 'front' }),
  bulk: category({ kind: 'selecting', selected: [] }),
  'category close': category({ kind: 'browsing' }),
  'stats close': summary({ kind: 'stats' })
}

function mountToolbar(name, { loading = false, can_start = true } = {}) {
  const chrome_screen = screenOf(POSITIONS[name])

  mockSessionContext({ view: { loading, can_start }, chrome: { chrome_screen } })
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

  test('deal hand button is disabled until the session can start', () => {
    const wrapper = mountToolbar('deal', { can_start: false })
    expect(wrapper.deal_hand.attributes('disabled')).toBe('true')
  })

  test('deal hand button shows the loading state while the session loads', () => {
    const wrapper = mountToolbar('deal', { loading: true })
    expect(wrapper.deal_hand.attributes('loading')).toBe('true')
  })

  test.each(['studying edit', 'summary edit'])(
    '%s renders the flip/done footer, dispatching flip and stop-edit',
    async (name) => {
      const wrapper = mountToolbar(name)
      const footer = wrapper.flip_done_footer
      await footer.vm.$emit('flip')
      await footer.vm.$emit('done')
      expect(mockDispatch).toHaveBeenNthCalledWith(1, intent('flip'))
      expect(mockDispatch).toHaveBeenNthCalledWith(2, intent('stop-edit'))
    }
  )

  test('bulk renders summary-bulk-actions-bar', () => {
    const wrapper = mountToolbar('bulk')
    expect(wrapper.bulk_actions_bar.exists()).toBe(true)
  })

  test('none renders none of the page-specific buttons', () => {
    const wrapper = mountToolbar('none')
    expect(wrapper.deal_hand.exists()).toBe(false)
    expect(wrapper.begin.exists()).toBe(false)
    expect(wrapper.close.exists()).toBe(false)
    expect(wrapper.flip_done_footer.exists()).toBe(false)
    expect(wrapper.bulk_actions_bar.exists()).toBe(false)
  })

  test.each(['category close', 'stats close'])(
    '%s renders the close button, dispatching exit',
    async (name) => {
      const wrapper = mountToolbar(name)
      expect(wrapper.close.exists()).toBe(true)

      await wrapper.close.trigger('press')
      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent('exit'))
    }
  )
})
