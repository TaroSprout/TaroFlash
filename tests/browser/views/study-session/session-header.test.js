import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { SessionHeader } from '@tests/support/views/study-session/sections/session-header/session-header.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { setupTestPinia } from '@tests/fixtures/pinia'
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
  emits: ['end', 'edit', 'move', 'delete', 'settings'],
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
          h('button', { 'data-testid': 'menu-delete', onClick: () => emit('delete') }),
          h('button', { 'data-testid': 'menu-settings', onClick: () => emit('settings') })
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

const RoundSettingsButtonStub = defineComponent({
  name: 'RoundSettingsButton',
  emits: ['press'],
  setup(_props, { emit }) {
    return () => h('button', { 'data-testid': 'round-settings', onClick: () => emit('press') })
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
  current_page = 'studying',
  ...chrome
} = {}) {
  mockSessionContext({
    view: { can_edit, is_selecting, pouch_open },
    chrome: {
      title: 'My Deck',
      nav_mode: 'menu',
      header_page: current_page,
      show_summary_select_button: false,
      ...chrome
    }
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
        RoundSettingsButton: RoundSettingsButtonStub,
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

    test('leaves the header end empty, even when a select button is requested', () => {
      const wrapper = mountHeader({ show_summary_select_button: true })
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
      ['menu-delete', { kind: 'delete-cards', target: { kind: 'active' } }],
      ['menu-settings', { kind: 'open-settings' }]
    ])('the %s action dispatches %o', async (testid, expected) => {
      const wrapper = mountHeader()

      await SlotProbe.in(wrapper, testid).trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent(expected))
    })
  })

  test('passes the title to the dialog card header', () => {
    const wrapper = mountHeader({ nav_mode: 'close', title: 'Spanish' })
    expect(wrapper.header.title.text()).toBe('Spanish')
  })

  test('places the nav button in the header start with the given mode', () => {
    const wrapper = mountHeader({ nav_mode: 'back' })
    const nav = SlotProbe.in(wrapper.header.start, 'nav-button')

    expect(nav.attr('data-mode')).toBe('back')
  })

  test('pressing the nav button dispatches back', async () => {
    const wrapper = mountHeader({ nav_mode: 'close' })

    await SlotProbe.in(wrapper, 'nav-button').trigger('click')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'back' }))
  })

  test.each(['close', 'back'])('shows no score in %s nav mode', (nav_mode) => {
    const wrapper = mountHeader({ nav_mode })
    expect(SlotProbe.in(wrapper, 'header-score').exists).toBe(false)
  })

  test('the round page shows the settings button in the header end, with no menu or visible progress strip', () => {
    const wrapper = mountHeader({ nav_mode: 'close', current_page: 'round' })

    expect(SlotProbe.in(wrapper.header.end, 'round-settings').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'header-progress').classes('invisible')).toBe(true)
    expect(SlotProbe.in(wrapper, 'header-menu').exists).toBe(false)
  })

  test('the round page settings button dispatches open-settings', async () => {
    const wrapper = mountHeader({ nav_mode: 'close', current_page: 'round' })

    await SlotProbe.in(wrapper, 'round-settings').trigger('click')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'open-settings' }))
  })

  describe('hand page', () => {
    const current_page = 'hand'
    const nav_mode = 'back'

    test('shows the back button and the title', () => {
      const wrapper = mountHeader({ nav_mode, current_page, title: 'Your Hand' })

      expect(SlotProbe.in(wrapper.header.start, 'nav-button').attr('data-mode')).toBe('back')
      expect(SlotProbe.in(wrapper.header.root, 'session-header__title').text()).toBe('Your Hand')
    })

    test('shows the pouch button labelled Pouch in place of the settings button', () => {
      const wrapper = mountHeader({ nav_mode, current_page })
      const pouch = SlotProbe.in(wrapper.header.end, 'session-header__pouch')

      expect(SlotProbe.in(pouch.root, 'tooltip-text').text()).toBe('Pouch')
      expect(SlotProbe.in(wrapper, 'round-settings').exists).toBe(false)
    })

    function pouchOf(wrapper) {
      return SlotProbe.in(wrapper.header.end, 'session-header__pouch')
    }

    function badgeOf(wrapper) {
      return SlotProbe.in(wrapper.header.end, 'session-header__pouch-badge')
    }

    test('badges the pouch with how many power-ups are ready to equip', () => {
      inventory.store.pouched = ['beginners_luck', 'hot_hand']
      const wrapper = mountHeader({ nav_mode, current_page })
      const badge = badgeOf(wrapper)

      expect(SlotProbe.in(badge, 'session-header__pouch-count').text()).toBe('2')
      expect(SlotProbe.in(badge, 'session-header__pouch-count').attr('aria-hidden')).toBe('true')
      expect(SlotProbe.in(badge, 'session-header__pouch-sr').text()).toBe('2 ready to equip')
    })

    test('hides the badge once the loadout is full', () => {
      inventory.store.loadoutFull = true
      const wrapper = mountHeader({ nav_mode, current_page })

      expect(badgeOf(wrapper).exists).toBe(false)
    })

    test('hides the badge and disables the pouch with nothing to equip', async () => {
      inventory.store.pouched = []
      const wrapper = mountHeader({ nav_mode, current_page })

      await pouchOf(wrapper).trigger('click')

      expect(badgeOf(wrapper).exists).toBe(false)
      expect(pouchOf(wrapper).attr('aria-disabled')).toBe('true')
      expect(mockDispatch).not.toHaveBeenCalled()
    })

    test('keeps an open pouch closable once it empties', async () => {
      inventory.store.pouched = []
      const wrapper = mountHeader({ nav_mode, current_page, pouch_open: true })

      await pouchOf(wrapper).trigger('click')

      expect(pouchOf(wrapper).attr('aria-disabled')).toBeUndefined()
      await vi.waitFor(() =>
        expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-pouch' }))
      )
    })

    test('pressing the pouch dispatches toggle-pouch', async () => {
      const wrapper = mountHeader({ nav_mode, current_page })

      await pouchOf(wrapper).trigger('click')

      await vi.waitFor(() =>
        expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-pouch' }))
      )
    })

    test.each([
      [false, 'false'],
      [true, 'true']
    ])('marks the pouch expanded=%s from the pouch state', (pouch_open, expected) => {
      const wrapper = mountHeader({ nav_mode, current_page, pouch_open })

      expect(pouchOf(wrapper).attr('aria-expanded')).toBe(expected)
    })
  })

  describe('swapping between the round and hand pages', () => {
    function navButtons(wrapper) {
      return SlotProbe.every(wrapper.header.start, { block: 'nav-button' })
    }

    function goTo(header_page, nav_mode, title) {
      const { chrome } = useStudySessionContext()

      chrome.header_page.value = header_page
      chrome.nav_mode.value = nav_mode
      chrome.title.value = title
    }

    test('cross-fades the nav button, title and end button on Deal Hand', async () => {
      const wrapper = mountHeader({ nav_mode: 'close', current_page: 'round', title: 'Round' })

      goTo('hand', 'back', 'Your Hand')
      await nextTick()

      expect(navButtons(wrapper).map((nav) => nav.attr('data-mode'))).toEqual(['close', 'back'])
      expect(wrapper.titles).toHaveLength(2)
      expect(SlotProbe.in(wrapper, 'round-settings').exists).toBe(true)
      expect(SlotProbe.in(wrapper, 'session-header__pouch').exists).toBe(true)

      await vi.waitFor(() => expect(navButtons(wrapper)).toHaveLength(1))
      expect(SlotProbe.in(wrapper, 'round-settings').exists).toBe(false)
    })

    test('cross-fades back on Back', async () => {
      const wrapper = mountHeader({ nav_mode: 'back', current_page: 'hand', title: 'Your Hand' })

      goTo('round', 'close', 'Round')
      await nextTick()

      expect(navButtons(wrapper)).toHaveLength(2)
      await vi.waitFor(() => expect(navButtons(wrapper)).toHaveLength(1))
      expect(navButtons(wrapper)[0].attr('data-mode')).toBe('close')
    })

    test('swaps instantly from the round page to its settings', async () => {
      const wrapper = mountHeader({ nav_mode: 'close', current_page: 'round', title: 'Round' })

      goTo('settings', 'back', 'Settings')
      await nextTick()

      expect(navButtons(wrapper).map((nav) => nav.attr('data-mode'))).toEqual(['back'])
      expect(SlotProbe.in(wrapper, 'round-settings').exists).toBe(false)
    })
  })

  describe('studying page cover (close nav mode)', () => {
    const nav_mode = 'close'

    test('shows the card menu in the header end, handing it can_edit', () => {
      const wrapper = mountHeader({ nav_mode, can_edit: false })
      const menu = SlotProbe.in(wrapper.header.end, 'header-menu')

      expect(menu.attr('data-can-edit')).toBe('false')
      expect(menu.attr('data-ending')).toBe('false')
    })

    test.each([
      ['menu-edit', { kind: 'edit' }],
      ['menu-move', { kind: 'move-cards', target: { kind: 'active' } }],
      ['menu-delete', { kind: 'delete-cards', target: { kind: 'active' } }],
      ['menu-settings', { kind: 'open-settings' }]
    ])('the %s action dispatches %o', async (testid, expected) => {
      const wrapper = mountHeader({ nav_mode })

      await SlotProbe.in(wrapper, testid).trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent(expected))
    })

    test('shows no select button even when one is requested', () => {
      const wrapper = mountHeader({ nav_mode, show_summary_select_button: true })
      expect(SlotProbe.in(wrapper, 'select-button').exists).toBe(false)
    })

    test('shows the progress strip', () => {
      const wrapper = mountHeader({ nav_mode })
      const progress = SlotProbe.in(wrapper.header.after, 'header-progress').root

      expect(getComputedStyle(progress.element).visibility).toBe('visible')
    })
  })

  describe.each(['payout', 'stats', 'summary-category'])('%s page', (current_page) => {
    const nav_mode = 'back'

    test('shows no menu', () => {
      const wrapper = mountHeader({ nav_mode, current_page })
      expect(SlotProbe.in(wrapper, 'header-menu').exists).toBe(false)
    })

    test('hides the progress strip without removing it', () => {
      const wrapper = mountHeader({ nav_mode, current_page })
      const progress = SlotProbe.in(wrapper, 'header-progress').root

      expect(getComputedStyle(progress.element).visibility).toBe('hidden')
    })
  })

  describe('summary-category page select button', () => {
    const current_page = 'summary-category'
    const nav_mode = 'back'

    test('shows the select button when requested, handing it is_selecting', () => {
      const wrapper = mountHeader({
        nav_mode,
        current_page,
        show_summary_select_button: true,
        is_selecting: true
      })

      expect(SlotProbe.in(wrapper, 'select-button').attr('data-selecting')).toBe('true')
    })

    test('shows no select button when not requested', () => {
      const wrapper = mountHeader({ nav_mode, current_page })
      expect(SlotProbe.in(wrapper, 'select-button').exists).toBe(false)
    })

    test('pressing the select button dispatches toggle-selecting', async () => {
      const wrapper = mountHeader({ nav_mode, current_page, show_summary_select_button: true })

      await SlotProbe.in(wrapper, 'select-button').trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-selecting' }))
    })
  })
})
