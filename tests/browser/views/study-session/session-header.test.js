import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import SessionHeader from '@/views/study-session/session-header.vue'

const { title, nav_mode, header_page, show_summary_select_button, can_edit, is_selecting } =
  await vi.hoisted(async () => {
    const { ref } = await import('vue')
    return {
      title: ref('My Deck'),
      nav_mode: ref('stop'),
      header_page: ref('studying'),
      show_summary_select_button: ref(false),
      can_edit: ref(true),
      is_selecting: ref(false)
    }
  })

const { mockDispatch } = vi.hoisted(() => ({ mockDispatch: vi.fn() }))

vi.mock('@/views/study-session/composables/study-session-context', () => ({
  useStudySessionContext: () => ({
    view: { can_edit, is_selecting },
    chrome: { title, nav_mode, header_page, show_summary_select_button },
    dispatch: mockDispatch
  })
}))

function intent(value) {
  return { type: 'intent', intent: value }
}

const HeaderStub = defineComponent({
  name: 'DialogCardHeader',
  props: ['title'],
  setup(props, { slots }) {
    return () =>
      h('header', { 'data-testid': 'dialog-card-header' }, [
        h('h1', { 'data-testid': 'dialog-card-header__title' }, props.title),
        h('div', { 'data-testid': 'dialog-card-header__start' }, slots.start?.()),
        h('div', { 'data-testid': 'dialog-card-header__end' }, slots.end?.()),
        h('div', { 'data-testid': 'dialog-card-header__after' }, slots.after?.())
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
  props: ['can_edit'],
  emits: ['edit', 'move', 'delete', 'settings'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'header-menu', 'data-can-edit': String(props.can_edit) }, [
        h('button', { 'data-testid': 'menu-edit', onClick: () => emit('edit') }),
        h('button', { 'data-testid': 'menu-move', onClick: () => emit('move') }),
        h('button', { 'data-testid': 'menu-delete', onClick: () => emit('delete') }),
        h('button', { 'data-testid': 'menu-settings', onClick: () => emit('settings') })
      ])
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

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

beforeEach(() => {
  mockDispatch.mockClear()
})

function mountHeader(state = {}) {
  const resolved = {
    title: 'My Deck',
    nav_mode: 'stop',
    current_page: 'studying',
    can_edit: true,
    show_summary_select_button: false,
    is_selecting: false,
    ...state
  }
  title.value = resolved.title
  nav_mode.value = resolved.nav_mode
  header_page.value = resolved.current_page
  can_edit.value = resolved.can_edit
  show_summary_select_button.value = resolved.show_summary_select_button
  is_selecting.value = resolved.is_selecting

  const wrapper = mount(SessionHeader, {
    attachTo: document.body,
    global: {
      stubs: {
        DialogCardHeader: HeaderStub,
        SessionHeaderNavButton: NavButtonStub,
        SessionHeaderMenu: MenuStub,
        SummarySelectButton: SelectButtonStub,
        SessionProgress: ProgressStub
      }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

describe('SessionHeader', () => {
  test('passes the title to the dialog card header', () => {
    const wrapper = mountHeader({ title: 'Spanish' })
    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('Spanish')
  })

  test('places the nav button in the header start with the given mode', () => {
    const wrapper = mountHeader({ nav_mode: 'back' })
    const nav = wrapper.find('[data-testid="dialog-card-header__start"] [data-testid="nav-button"]')

    expect(nav.attributes('data-mode')).toBe('back')
  })

  test('pressing the nav button dispatches back', async () => {
    const wrapper = mountHeader()

    await wrapper.find('[data-testid="nav-button"]').trigger('click')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'back' }))
  })

  describe('studying page', () => {
    test('shows the menu in the header end, handing it can_edit', () => {
      const wrapper = mountHeader({ can_edit: false })
      const menu = wrapper.find(
        '[data-testid="dialog-card-header__end"] [data-testid="header-menu"]'
      )

      expect(menu.attributes('data-can-edit')).toBe('false')
    })

    test.each([
      ['menu-edit', { kind: 'edit' }],
      ['menu-move', { kind: 'move-cards', target: { kind: 'active' } }],
      ['menu-delete', { kind: 'delete-cards', target: { kind: 'active' } }],
      ['menu-settings', { kind: 'open-settings' }]
    ])('the %s action dispatches %o', async (testid, expected) => {
      const wrapper = mountHeader()

      await wrapper.find(`[data-testid="${testid}"]`).trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent(expected))
    })

    test('shows no select button even when one is requested', () => {
      const wrapper = mountHeader({ show_summary_select_button: true })
      expect(wrapper.find('[data-testid="select-button"]').exists()).toBe(false)
    })

    test('shows the progress strip', () => {
      const wrapper = mountHeader()
      const progress = wrapper.find(
        '[data-testid="dialog-card-header__after"] [data-testid="header-progress"]'
      )

      expect(getComputedStyle(progress.element).visibility).toBe('visible')
    })
  })

  describe.each(['payout', 'stats', 'summary-category'])('%s page', (current_page) => {
    test('shows no menu', () => {
      const wrapper = mountHeader({ current_page })
      expect(wrapper.find('[data-testid="header-menu"]').exists()).toBe(false)
    })

    test('hides the progress strip without removing it', () => {
      const wrapper = mountHeader({ current_page })
      const progress = wrapper.find('[data-testid="header-progress"]')

      expect(getComputedStyle(progress.element).visibility).toBe('hidden')
    })
  })

  describe('summary-category page select button', () => {
    const current_page = 'summary-category'

    test('shows the select button when requested, handing it is_selecting', () => {
      const wrapper = mountHeader({
        current_page,
        show_summary_select_button: true,
        is_selecting: true
      })

      expect(wrapper.find('[data-testid="select-button"]').attributes('data-selecting')).toBe(
        'true'
      )
    })

    test('shows no select button when not requested', () => {
      const wrapper = mountHeader({ current_page })
      expect(wrapper.find('[data-testid="select-button"]').exists()).toBe(false)
    })

    test('pressing the select button dispatches toggle-selecting', async () => {
      const wrapper = mountHeader({ current_page, show_summary_select_button: true })

      await wrapper.find('[data-testid="select-button"]').trigger('click')

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'toggle-selecting' }))
    })
  })
})
