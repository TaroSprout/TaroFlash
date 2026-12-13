import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { computed, defineComponent, h, nextTick, reactive } from 'vue'
import { SessionHeader } from '@tests/support/views/study-session/sections/session-header/session-header.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { testOutcome } from '@tests/fixtures/study-session'
import { PayoutScore } from '@tests/support/views/study-session/sections/session-payout/payout-score/payout-score.js'
import { setupTestPinia } from '@tests/fixtures/pinia'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { screenOf } from '@/views/study-session/machine/session-screen'
import {
  intent,
  mockSessionContext,
  sessionDispatch as mockDispatch,
  useStudySessionContext
} from '@tests/helpers/study-session-context-mock'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const inventory = vi.hoisted(() => ({ store: null }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventory.store }))

const sfx = vi.hoisted(() => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => sfx)

const HeaderStub = defineComponent({
  name: 'DialogCardHeader',
  props: ['title'],
  setup(props, { slots }) {
    return () =>
      h('header', { 'data-testid': 'dialog-card-header' }, [
        h('div', { 'data-testid': 'dialog-card-header__start' }, slots.start?.()),
        slots.center
          ? slots.center()
          : h('h1', { 'data-testid': 'dialog-card-header__title' }, props.title),
        h('div', { 'data-testid': 'dialog-card-header__end' }, slots.end?.())
      ])
  }
})

const NavButtonStub = defineComponent({
  name: 'SessionHeaderNavButton',
  props: ['mode'],
  emits: ['press'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-testid': 'nav-button',
        'data-mode': props.mode,
        onClick: () => emit('press')
      })
  }
})

const ScoreStub = defineComponent({
  name: 'SessionHeaderScore',
  setup() {
    return () => h('div', { 'data-testid': 'header-score' })
  }
})

const TooltipStub = defineComponent({
  name: 'UiTooltip',
  inheritAttrs: false,
  setup(_props, { slots, attrs }) {
    return () =>
      h('button', attrs, [
        slots.default?.(),
        h('span', { 'data-testid': 'tooltip-text' }, slots.tooltip?.())
      ])
  }
})

const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })

const STUDYING = study('studying')
const RESUMING = study('resuming')
const COVER = study('cover')
const HAND = study('hand')
const PAYOUT = { phase: 'summary' }
const SCORE_HANDLES = {
  registerPayoutScore: vi.fn(),
  unregisterPayoutScore: vi.fn(),
  registerScoreHeader: vi.fn(),
  unregisterScoreHeader: vi.fn()
}

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

beforeEach(() => {
  setupTestPinia()
  mockDispatch.mockClear()
  sfx.emitSfx.mockClear()
  inventory.store = reactive({ pouched: ['beginners_luck'], loadoutFull: false })
})

function mountHeader({
  can_edit = true,
  pouch_open = false,
  hand_charges = {},
  pending_choice = null,
  position = STUDYING,
  title = 'My Deck',
  session_score = null,
  round_target = null,
  round_outcome = null,
  attach_to = document.body,
  header_stub = HeaderStub,
  score_stub = ScoreStub
} = {}) {
  const screen = screenOf(position)

  mockSessionContext({
    view: {
      can_edit,
      pouch_open,
      hand_charges,
      pending_choice,
      session_score,
      round_target,
      round_outcome,
      payout_beat: 'rest',
      score_beat: { bank: 'still', shown: { points: 900, fortune: 1.5 }, arrival: null }
    },
    chrome: { title, screen, chrome_move: { from: null, to: screen } },
    handles: SCORE_HANDLES
  })

  const wrapper = SessionHeader.mount({
    attachTo: attach_to,
    global: {
      provide: { [dialogCardViewportKey]: computed(() => 'mobile') },
      stubs: {
        DialogCardHeader: header_stub,
        SessionHeaderNavButton: NavButtonStub,
        SessionHeaderScore: score_stub,
        UiTooltip: TooltipStub,
        transition: false
      }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

describe('SessionHeader', () => {
  describe('while studying (stop nav mode)', () => {
    test('puts the stop button in the header start', () => {
      const wrapper = mountHeader()
      const nav = SlotProbe.in(wrapper.header.start, 'nav-button')

      expect(nav.attr('data-mode')).toBe('stop')
    })

    test('pressing stop dispatches back', async () => {
      const wrapper = mountHeader()

      await SlotProbe.in(wrapper, 'nav-button').trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'back' }))
    })

    test('shows the score in place of the title', () => {
      const wrapper = mountHeader()

      expect(SlotProbe.in(wrapper.header.root, 'header-score').exists).toBe(true)
      expect(wrapper.header.title.exists()).toBe(false)
    })

    test('shows the pouch button in the header end', () => {
      const wrapper = mountHeader()
      expect(SlotProbe.in(wrapper.header.end, 'session-header__pouch').exists).toBe(true)
    })

    function badgeOf(wrapper) {
      return SlotProbe.in(wrapper.header.end, 'session-header__pouch-badge')
    }

    test('badges the pouch with how many hand-played power-ups have charges left', () => {
      inventory.store.pouched = ['beginners_luck', 'hot_hand', 'steady_hand']
      const wrapper = mountHeader({ hand_charges: { draw_again: 10 } })
      const badge = badgeOf(wrapper)

      expect(SlotProbe.in(badge, 'session-header__pouch-count').text()).toBe('1')
      expect(SlotProbe.in(badge, 'session-header__pouch-sr').text()).toBe('1 in your pouch')
    })

    test('hides the badge and disables the pouch with no charges left', async () => {
      const wrapper = mountHeader({ hand_charges: { draw_again: 0 } })
      const pouch = SlotProbe.in(wrapper.header.end, 'session-header__pouch')

      await pouch.trigger('click')

      expect(badgeOf(wrapper).exists).toBe(false)
      expect(pouch.attr('aria-disabled')).toBe('true')
      expect(mockDispatch).not.toHaveBeenCalled()
    })

    test.each([
      ['closed', false, null, 'ui.select'],
      ['open', true, null, 'ui.deselect']
    ])(
      'pressing the %s pouch sounds its own press',
      async (_, pouch_open, pending_choice, role) => {
        const wrapper = mountHeader({ hand_charges: { draw_again: 1 }, pouch_open, pending_choice })

        await SlotProbe.in(wrapper.header.end, 'session-header__pouch').trigger('click')

        await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled())
        expect(sfx.emitSfx).toHaveBeenCalledWith(role)
      }
    )

    test('pressing the pouch while an offer is open leaves the cancel sound to the session', async () => {
      const pending_choice = {
        key: 'draw_again',
        kind: 'trade-card',
        cards: [{ card_id: 2, deck_id: 1 }]
      }
      const wrapper = mountHeader({
        hand_charges: { draw_again: 1 },
        pouch_open: true,
        pending_choice
      })

      await SlotProbe.in(wrapper.header.end, 'session-header__pouch').trigger('click')

      await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled())
      expect(sfx.emitSfx).not.toHaveBeenCalled()
    })

    test('pressing the pouch dispatches toggle-pouch', async () => {
      const wrapper = mountHeader({ hand_charges: { draw_again: 1 } })

      await SlotProbe.in(wrapper.header.end, 'session-header__pouch').trigger('click')

      await vi.waitFor(() =>
        expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-pouch' }))
      )
    })
  })

  describe('center width', () => {
    const DESKTOP_CENTER = 440

    function mountIn(width, position) {
      const zone = document.createElement('div')
      zone.style.width = `${width}px`
      document.body.append(zone)

      const wrapper = mountHeader({ attach_to: zone, header_stub: false, position })

      return {
        zone: zone.getBoundingClientRect(),
        center: wrapper.center_swap.element.getBoundingClientRect()
      }
    }

    afterEach(() => {
      while (mounted.length > 0) mounted.pop().unmount()
      document.body.replaceChildren()
    })

    test.each([
      ['score', STUDYING],
      ['payout score', PAYOUT]
    ])('keeps the %s inside a narrow content zone', (_, position) => {
      const { zone, center } = mountIn(320, position)

      expect(center.width).toBeGreaterThan(0)
      expect(center.left).toBeGreaterThanOrEqual(zone.left)
      expect(center.right).toBeLessThanOrEqual(zone.right)
    })

    test('holds the score at its full width where there is room', () => {
      const { center } = mountIn(900, STUDYING)

      expect(center.width).toBe(DESKTOP_CENTER)
    })
  })

  test('keeps the same gap between the score and its bar from studying to payout', () => {
    const session_score = { points: 900, fortune: 1.5 }
    const gaps = [STUDYING, PAYOUT].map((position) => {
      const wrapper = mountHeader({
        position,
        header_stub: false,
        score_stub: false,
        session_score,
        round_target: 1000,
        round_outcome: testOutcome({ score: session_score, target: 1000 })
      })
      const points = SlotProbe.in(wrapper.center_swap, 'score-tally').root.element
      const bar = SlotProbe.in(wrapper.center_swap, 'score-track__bar').root.element

      return bar.getBoundingClientRect().top - points.getBoundingClientRect().bottom
    })

    expect(gaps[0]).toBeGreaterThan(0)
    expect(gaps[1]).toBe(gaps[0])
  })

  test('passes the title to the dialog card header', () => {
    const wrapper = mountHeader({ position: RESUMING, title: 'Spanish' })
    expect(wrapper.header.title.text()).toBe('Spanish')
  })

  test('places the nav button in the header start with the given mode', () => {
    const wrapper = mountHeader({ position: HAND })
    const nav = SlotProbe.in(wrapper.header.start, 'nav-button')

    expect(nav.attr('data-mode')).toBe('back')
  })

  test('pressing the nav button dispatches back', async () => {
    const wrapper = mountHeader({ position: COVER })

    await SlotProbe.in(wrapper, 'nav-button').trigger('click')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'back' }))
  })

  test.each([
    ['close', COVER],
    ['back', HAND]
  ])('shows no score in %s nav mode', (_nav, position) => {
    const wrapper = mountHeader({ position })
    expect(SlotProbe.in(wrapper, 'header-score').exists).toBe(false)
  })

  describe('payout', () => {
    test('tallies the payout score in place of the title', () => {
      const session_score = { points: 900, fortune: 1.5 }
      const round_outcome = testOutcome({ score: session_score, target: 1000 })
      const wrapper = mountHeader({ position: PAYOUT, session_score, round_outcome })

      const score = new PayoutScore(wrapper.header)
      expect(score.tally.points.text()).toBe('900')
      expect(score.tally.fortune.text()).toBe('1.5')
      expect(wrapper.header.title.exists()).toBe(false)
    })

    test('hands the payout its score to sweep while it is shown', () => {
      SCORE_HANDLES.registerPayoutScore.mockClear()
      SCORE_HANDLES.unregisterPayoutScore.mockClear()
      const wrapper = mountHeader({ position: PAYOUT })

      const [handle] = SCORE_HANDLES.registerPayoutScore.mock.calls[0]
      expect(handle).toEqual({ sweep: expect.any(Function), cancel: expect.any(Function) })

      wrapper.wrapper.unmount()
      mounted.pop()

      expect(SCORE_HANDLES.unregisterPayoutScore).toHaveBeenCalledWith(handle)
    })

    test('closes from the payout', () => {
      const wrapper = mountHeader({ position: PAYOUT })

      expect(
        SlotProbe.every(wrapper.header.start, { block: 'nav-button' })[0].attr('data-mode')
      ).toBe('close')
    })

    test('fades the payout score into the round title on Cash Out', async () => {
      const wrapper = mountHeader({ position: PAYOUT })
      const { chrome } = useStudySessionContext()
      const to = screenOf(study('loading'))

      chrome.chrome_move.value = { from: chrome.screen.value, to }
      chrome.screen.value = to
      chrome.title.value = 'Round'
      await nextTick()

      expect(SlotProbe.in(wrapper.header.root, 'session-header__payout-score').exists).toBe(true)
      expect(wrapper.titles).toHaveLength(1)

      await vi.waitFor(() =>
        expect(SlotProbe.in(wrapper.header.root, 'session-header__payout-score').exists).toBe(false)
      )
    })
  })

  describe('hand page', () => {
    const position = HAND

    test('shows the back button and the title', () => {
      const wrapper = mountHeader({ position, title: 'Your Hand' })

      expect(SlotProbe.in(wrapper.header.start, 'nav-button').attr('data-mode')).toBe('back')
      expect(SlotProbe.in(wrapper.header.root, 'session-header__title').text()).toBe('Your Hand')
    })

    test('shows the pouch button labelled Pouch', () => {
      const wrapper = mountHeader({ position })
      const pouch = SlotProbe.in(wrapper.header.end, 'session-header__pouch')

      expect(SlotProbe.in(pouch.root, 'tooltip-text').text()).toBe('Pouch')
    })

    function pouchOf(wrapper) {
      return SlotProbe.in(wrapper.header.end, 'session-header__pouch')
    }

    function badgeOf(wrapper) {
      return SlotProbe.in(wrapper.header.end, 'session-header__pouch-badge')
    }

    test('badges the pouch with how many power-ups are ready to equip', () => {
      inventory.store.pouched = ['beginners_luck', 'hot_hand']
      const wrapper = mountHeader({ position })
      const badge = badgeOf(wrapper)

      expect(SlotProbe.in(badge, 'session-header__pouch-count').text()).toBe('2')
      expect(SlotProbe.in(badge, 'session-header__pouch-count').attr('aria-hidden')).toBe('true')
      expect(SlotProbe.in(badge, 'session-header__pouch-sr').text()).toBe('2 ready to equip')
    })

    test('hides the badge once the loadout is full', () => {
      inventory.store.loadoutFull = true
      const wrapper = mountHeader({ position })

      expect(badgeOf(wrapper).exists).toBe(false)
    })

    test('hides the badge and disables the pouch with nothing to equip', async () => {
      inventory.store.pouched = []
      const wrapper = mountHeader({ position })

      await pouchOf(wrapper).trigger('click')

      expect(badgeOf(wrapper).exists).toBe(false)
      expect(pouchOf(wrapper).attr('aria-disabled')).toBe('true')
      expect(mockDispatch).not.toHaveBeenCalled()
    })

    test('keeps an open pouch closable once it empties', async () => {
      inventory.store.pouched = []
      const wrapper = mountHeader({ position, pouch_open: true })

      await pouchOf(wrapper).trigger('click')

      expect(pouchOf(wrapper).attr('aria-disabled')).toBeUndefined()
      await vi.waitFor(() =>
        expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-pouch' }))
      )
    })

    test.each([
      ['closed', false, null, 'ui.select'],
      ['open', true, null, 'ui.deselect']
    ])(
      'pressing the %s pouch sounds its own press',
      async (_, pouch_open, pending_choice, role) => {
        const wrapper = mountHeader({ hand_charges: { draw_again: 1 }, pouch_open, pending_choice })

        await SlotProbe.in(wrapper.header.end, 'session-header__pouch').trigger('click')

        await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled())
        expect(sfx.emitSfx).toHaveBeenCalledWith(role)
      }
    )

    test('pressing the pouch while an offer is open leaves the cancel sound to the session', async () => {
      const pending_choice = {
        key: 'draw_again',
        kind: 'trade-card',
        cards: [{ card_id: 2, deck_id: 1 }]
      }
      const wrapper = mountHeader({
        hand_charges: { draw_again: 1 },
        pouch_open: true,
        pending_choice
      })

      await SlotProbe.in(wrapper.header.end, 'session-header__pouch').trigger('click')

      await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled())
      expect(sfx.emitSfx).not.toHaveBeenCalled()
    })

    test('pressing the pouch dispatches toggle-pouch', async () => {
      const wrapper = mountHeader({ position })

      await pouchOf(wrapper).trigger('click')

      await vi.waitFor(() =>
        expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-pouch' }))
      )
    })

    test.each([
      [false, 'false'],
      [true, 'true']
    ])('marks the pouch expanded=%s from the pouch state', (pouch_open, expected) => {
      const wrapper = mountHeader({ position, pouch_open })

      expect(pouchOf(wrapper).attr('aria-expanded')).toBe(expected)
    })
  })

  describe('swapping between the round and hand pages', () => {
    function navButtons(wrapper) {
      return SlotProbe.every(wrapper.header.start, { block: 'nav-button' })
    }

    function goTo(position, title) {
      const { chrome } = useStudySessionContext()
      const to = screenOf(position)

      chrome.chrome_move.value = { from: chrome.screen.value, to }
      chrome.screen.value = to
      chrome.title.value = title
    }

    test('cross-fades the nav button and title on Deal Hand', async () => {
      const wrapper = mountHeader({ position: COVER, title: 'Round' })

      goTo(HAND, 'Your Hand')
      await nextTick()

      expect(navButtons(wrapper).map((nav) => nav.attr('data-mode'))).toEqual(['close', 'back'])
      expect(wrapper.titles).toHaveLength(2)
      expect(SlotProbe.in(wrapper, 'session-header__pouch').exists).toBe(true)

      await vi.waitFor(() => expect(navButtons(wrapper)).toHaveLength(1))
    })

    test('cross-fades back on Back', async () => {
      const wrapper = mountHeader({ position: HAND, title: 'Your Hand' })

      goTo(COVER, 'Round')
      await nextTick()

      expect(navButtons(wrapper)).toHaveLength(2)
      await vi.waitFor(() => expect(navButtons(wrapper)).toHaveLength(1))
      expect(navButtons(wrapper)[0].attr('data-mode')).toBe('close')
    })

    test('cross-fades the title into the score as the hand deals into studying', async () => {
      const wrapper = mountHeader({ position: HAND, title: 'Your Hand' })

      goTo(STUDYING, '')
      await nextTick()

      expect(SlotProbe.in(wrapper.center_swap, 'header-score').exists).toBe(true)
      expect(wrapper.titles).toHaveLength(1)
      await vi.waitFor(() => expect(wrapper.titles).toHaveLength(0))
      expect(SlotProbe.in(wrapper.center_swap, 'header-score').exists).toBe(true)
    })

    test('keeps the pouch in place as the hand deals into studying', async () => {
      const wrapper = mountHeader({ position: HAND, title: 'Your Hand' })
      const pouches = () => SlotProbe.every(wrapper.header.end, { block: 'session-header__pouch' })

      goTo(STUDYING, '')
      await nextTick()

      expect(pouches()).toHaveLength(1)
    })

    test('cross-fades the back button into the stop button as the hand deals into studying', async () => {
      const wrapper = mountHeader({ position: HAND, title: 'Your Hand' })

      goTo(STUDYING, '')
      await nextTick()

      expect(navButtons(wrapper).map((nav) => nav.attr('data-mode'))).toEqual(['back', 'stop'])
      await vi.waitFor(() => expect(navButtons(wrapper)).toHaveLength(1))
      expect(navButtons(wrapper)[0].attr('data-mode')).toBe('stop')
    })

    test('swaps instantly from the round page to studying', async () => {
      const wrapper = mountHeader({ position: COVER, title: 'Round' })

      goTo(STUDYING, '')
      await nextTick()

      expect(navButtons(wrapper).map((nav) => nav.attr('data-mode'))).toEqual(['stop'])
    })
  })
})
