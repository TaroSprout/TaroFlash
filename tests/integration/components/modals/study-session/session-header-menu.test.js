import { describe, test, expect } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { SessionHeaderMenu } from '@tests/support/views/study-session/sections/session-header-menu/session-header-menu.js'

// ── Stubs ─────────────────────────────────────────────────────────────────────

// Captures the options prop passed to the dropdown so tests can inspect
// disabled flags / labels without dealing with the real popover/floating-ui.
let capturedOptions = []
let capturedTrigger = {}

const DropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  emits: ['select'],
  props: ['options', 'triggerIcon', 'triggerLabel', 'position', 'variant'],
  setup(props, { emit }) {
    capturedOptions = props.options ?? []
    capturedTrigger = {
      icon: props.triggerIcon,
      label: props.triggerLabel,
      position: props.position,
      variant: props.variant
    }
    return () =>
      h(
        'div',
        { 'data-testid': 'session-header__menu' },
        capturedOptions.map((option) =>
          h(
            'button',
            {
              'data-testid': `dropdown-select-${option.value}`,
              onClick: () => emit('select', option)
            },
            option.label
          )
        )
      )
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountMenu(props = {}) {
  capturedOptions = []
  return SessionHeaderMenu.mount({
    props,
    global: { stubs: { UiDropdownButton: DropdownButtonStub } }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('SessionHeaderMenu', () => {
  test('renders the gear-trigger dropdown menu', () => {
    const wrapper = mountMenu()
    expect(wrapper.menu.exists()).toBe(true)
  })

  // ── options: edit, move, delete, settings — no toggle-ratings ─

  test('provides exactly four options: edit, move, delete, settings — no toggle-ratings', () => {
    mountMenu()
    expect(capturedOptions).toHaveLength(4)
    expect(capturedOptions.map((o) => o.value)).toEqual(['edit', 'move', 'delete', 'settings'])
  })

  // ── can_edit gates edit/move/delete only ──────────────────────

  test('edit/move/delete options are disabled when can_edit is false', () => {
    mountMenu({ can_edit: false })
    const action_options = capturedOptions.filter((o) => o.value !== 'settings')
    expect(action_options).toHaveLength(3)
    expect(action_options.every((o) => o.disabled === true)).toBe(true)
  })

  test('edit/move/delete options are enabled when can_edit is true', () => {
    mountMenu({ can_edit: true })
    const action_options = capturedOptions.filter((o) => o.value !== 'settings')
    expect(action_options).toHaveLength(3)
    expect(action_options.every((o) => o.disabled === false)).toBe(true)
  })

  test('settings option carries no disabled flag regardless of can_edit', () => {
    mountMenu({ can_edit: false })
    const settings_option = capturedOptions.find((o) => o.value === 'settings')
    expect(settings_option.disabled).toBeUndefined()
  })

  // ── selecting each option emits the matching event ──────────

  test('selecting edit emits "edit"', async () => {
    const wrapper = mountMenu({ can_edit: true })
    await wrapper.option('edit').trigger('click')
    expect(wrapper.emitted('edit')).toHaveLength(1)
  })

  test('selecting move emits "move"', async () => {
    const wrapper = mountMenu({ can_edit: true })
    await wrapper.option('move').trigger('click')
    expect(wrapper.emitted('move')).toHaveLength(1)
  })

  test('selecting delete emits "delete"', async () => {
    const wrapper = mountMenu({ can_edit: true })
    await wrapper.option('delete').trigger('click')
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  test('selecting settings emits "settings"', async () => {
    const wrapper = mountMenu()
    await wrapper.option('settings').trigger('click')
    expect(wrapper.emitted('settings')).toHaveLength(1)
  })

  // ── ending: the studying header's "more" menu ─────────────────

  test('without ending, the trigger is the ghost hammer anchored at the end', () => {
    mountMenu()
    expect(capturedTrigger).toEqual({
      icon: 'hammer',
      label: undefined,
      position: 'bottom-end',
      variant: 'ghost'
    })
  })

  test('with ending, the trigger is the solid "more" button anchored at the start', () => {
    mountMenu({ ending: true })
    expect(capturedTrigger).toEqual({
      icon: 'more',
      label: 'More',
      position: 'bottom-start',
      variant: undefined
    })
  })

  test('with ending, the end option leads the four card options', () => {
    mountMenu({ ending: true })
    expect(capturedOptions.map((o) => o.value)).toEqual([
      'end',
      'edit',
      'move',
      'delete',
      'settings'
    ])
  })

  test('the end option carries the stop icon and is never disabled', () => {
    mountMenu({ ending: true, can_edit: false })
    const end_option = capturedOptions.find((o) => o.value === 'end')
    expect(end_option).toMatchObject({ icon: 'stop', label: 'End session' })
    expect(end_option.disabled).toBeUndefined()
  })

  test('selecting end emits "end"', async () => {
    const wrapper = mountMenu({ ending: true })
    await wrapper.option('end').trigger('click')
    expect(wrapper.emitted('end')).toHaveLength(1)
  })
})
