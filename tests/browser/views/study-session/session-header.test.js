import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { SessionHeader } from '@tests/support/views/study-session/sections/session-header/session-header.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { setupTestPinia } from '@tests/fixtures/pinia'
import { screenOf } from '@/views/study-session/session-screen'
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
        h('div', { 'data-testid': 'dialog-card-header__end' }, slots.end?.()),
        slots.after ? h('div', { 'data-testid': 'dialog-card-header__after' }, slots.after()) : null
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

const MenuStub = defineComponent({
  name: 'SessionHeaderMenu',
  props: { can_edit: Boolean, ending: Boolean },
  emits: ['end', 'edit', 'move', 'delete'],
  setup(props, { emit }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'header-menu',
          'data-can-edit': String(props.can_edit),
          'data-ending': String(props.ending)
        },
        [
          h('button', { 'data-testid': 'menu-end', onClick: () => emit('end') }),
          h('button', { 'data-testid': 'menu-edit', onClick: () => emit('edit') }),
          h('button', { 'data-testid': 'menu-move', onClick: () => emit('move') }),
          h('button', { 'data-testid': 'menu-delete', onClick: () => emit('delete') })
        ]
      )
  }
})

const ScoreStub = defineComponent({
  name: 'SessionHeaderScore',
  setup() {
    return () => h('div', { 'data-testid': 'header-score' })
  }
})

const SelectButtonStub = defineComponent({
  name: 'SummarySelectButton',
  props: ['is_selecting'],
  emits: ['press'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-testid': 'select-button',
        'data-selecting': String(props.is_selecting),
        onClick: () => emit('press')
      })
  }
})

const ProgressStub = defineComponent({
  name: 'SessionProgress',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () => h('div', { ...attrs, 'data-testid': 'header-progress' })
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
const summary = (view) => ({ phase: 'summary', view })
const category = (mode) => summary({ kind: 'category', category: 'new', mode })

const STUDYING = study('studying')
const RESUMING = study('resuming')
const COVER = study('cover')
const HAND = study('hand')
const PAYOUT = summary({ kind: 'payout' })
const STATS = summary({ kind: 'stats' })
const BROWSING = category({ kind: 'browsing' })
const SELECTING = category({ kind: 'selecting', selected: [] })
const EDITING = category({ kind: 'editing', card_id: 1, side: 'front' })

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

beforeEach(() => {
  setupTestPinia()
  mockDispatch.mockClear()
  inventory.store = reactive({ pouched: ['beginners_luck'], loadoutFull: false })
})

function mountHeader({
  can_edit = true,
  is_selecting = false,
  pouch_open = false,
  position = STUDYING,
  title = 'My Deck'
} = {}) {
  const chrome_screen = screenOf(position)

  mockSessionContext({
    view: { can_edit, is_selecting, pouch_open },
    chrome: { title, chrome_screen, chrome_move: { from: null, to: chrome_screen } }
  })

  const wrapper = SessionHeader.mount({
    attachTo: document.body,
    global: {
      stubs: {
        DialogCardHeader: HeaderStub,
        SessionHeaderNavButton: NavButtonStub,
        SessionHeaderMenu: MenuStub,
        SessionHeaderScore: ScoreStub,
        SummarySelectButton: SelectButtonStub,
        SessionProgress: ProgressStub,
        UiTooltip: TooltipStub,
        transition: false
      }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

describe('SessionHeader', () => {
  describe('while studying (menu nav mode)', () => {
    test('puts the ending menu in the header start, handing it can_edit', () => {
      const wrapper = mountHeader({ can_edit: false })
      const menu = SlotProbe.in(wrapper.header.start, 'header-menu')

      expect(menu.attr('data-ending')).toBe('true')
      expect(menu.attr('data-can-edit')).toBe('false')
    })

    test('shows no nav button', () => {
      const wrapper = mountHeader()
      expect(SlotProbe.in(wrapper, 'nav-button').exists).toBe(false)
    })

    test('shows the score in place of the title', () => {
      const wrapper = mountHeader()

      expect(SlotProbe.in(wrapper.header.root, 'header-score').exists).toBe(true)
      expect(wrapper.header.title.exists()).toBe(false)
    })

    test('leaves the header end empty', () => {
      const wrapper = mountHeader()
      expect(wrapper.header.end.text()).toBe('')
      expect(SlotProbe.in(wrapper, 'select-button').exists).toBe(false)
    })

    test('shows no progress strip', () => {
      const wrapper = mountHeader()

      expect(wrapper.header.after.exists()).toBe(false)
      expect(SlotProbe.in(wrapper, 'header-progress').exists).toBe(false)
    })

    test.each([
      ['menu-end', { kind: 'back' }],
      ['menu-edit', { kind: 'edit' }],
      ['menu-move', { kind: 'move-cards', target: { kind: 'active' } }],
      ['menu-delete', { kind: 'delete-cards', target: { kind: 'active' } }]
    ])('the %s action dispatches %o', async (testid, expected) => {
      const wrapper = mountHeader()

      await SlotProbe.in(wrapper, testid).trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent(expected))
    })
  })

  test('passes the title to the dialog card header', () => {
    const wrapper = mountHeader({ position: STATS, title: 'Spanish' })
    expect(wrapper.header.title.text()).toBe('Spanish')
  })

  test('places the nav button in the header start with the given mode', () => {
    const wrapper = mountHeader({ position: STATS })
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
    ['back', STATS]
  ])('shows no score in %s nav mode', (_nav, position) => {
    const wrapper = mountHeader({ position })
    expect(SlotProbe.in(wrapper, 'header-score').exists).toBe(false)
  })

  test('the round page shows no menu and no visible progress strip', () => {
    const wrapper = mountHeader({ position: COVER })

    expect(SlotProbe.in(wrapper, 'header-progress').classes('invisible')).toBe(true)
    expect(SlotProbe.in(wrapper, 'header-menu').exists).toBe(false)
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

      chrome.chrome_move.value = { from: chrome.chrome_screen.value, to }
      chrome.chrome_screen.value = to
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

    test('swaps instantly from the round page to studying', async () => {
      const wrapper = mountHeader({ position: COVER, title: 'Round' })

      goTo(STUDYING, '')
      await nextTick()

      expect(navButtons(wrapper)).toHaveLength(0)
    })
  })

  describe('resuming a session (close nav mode)', () => {
    const position = RESUMING

    test('shows the card menu in the header end, handing it can_edit', () => {
      const wrapper = mountHeader({ position, can_edit: false })
      const menu = SlotProbe.in(wrapper.header.end, 'header-menu')

      expect(menu.attr('data-can-edit')).toBe('false')
      expect(menu.attr('data-ending')).toBe('false')
    })

    test.each([
      ['menu-edit', { kind: 'edit' }],
      ['menu-move', { kind: 'move-cards', target: { kind: 'active' } }],
      ['menu-delete', { kind: 'delete-cards', target: { kind: 'active' } }]
    ])('the %s action dispatches %o', async (testid, expected) => {
      const wrapper = mountHeader({ position })

      await SlotProbe.in(wrapper, testid).trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent(expected))
    })

    test('shows no select button', () => {
      const wrapper = mountHeader({ position })
      expect(SlotProbe.in(wrapper, 'select-button').exists).toBe(false)
    })

    test('shows the progress strip', () => {
      const wrapper = mountHeader({ position })
      const progress = SlotProbe.in(wrapper.header.after, 'header-progress').root

      expect(getComputedStyle(progress.element).visibility).toBe('visible')
    })
  })

  describe.each([
    ['payout', PAYOUT],
    ['stats', STATS],
    ['summary-category', BROWSING]
  ])('%s page', (_page, position) => {
    test('shows no menu', () => {
      const wrapper = mountHeader({ position })
      expect(SlotProbe.in(wrapper, 'header-menu').exists).toBe(false)
    })

    test('hides the progress strip without removing it', () => {
      const wrapper = mountHeader({ position })
      const progress = SlotProbe.in(wrapper, 'header-progress').root

      expect(getComputedStyle(progress.element).visibility).toBe('hidden')
    })
  })

  describe('summary-category page select button', () => {
    test('shows the select button while browsing or selecting, handing it is_selecting', () => {
      const wrapper = mountHeader({ position: SELECTING, is_selecting: true })

      expect(SlotProbe.in(wrapper, 'select-button').attr('data-selecting')).toBe('true')
    })

    test('shows no select button while editing a card', () => {
      const wrapper = mountHeader({ position: EDITING })
      expect(SlotProbe.in(wrapper, 'select-button').exists).toBe(false)
    })

    test('pressing the select button dispatches toggle-selecting', async () => {
      const wrapper = mountHeader({ position: BROWSING })

      await SlotProbe.in(wrapper, 'select-button').trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-selecting' }))
    })
  })
})
