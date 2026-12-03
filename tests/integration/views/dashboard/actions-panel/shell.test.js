import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { DashboardActionsPanelShell } from '@tests/support/views/dashboard/sections/actions-panel/shell/shell.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { slotStub } from '@tests/helpers/slot-stub'

function mountShell(props, slots) {
  return DashboardActionsPanelShell.mount({ props, slots })
}

describe('DashboardActionsPanelShell (views/dashboard/actions-panel/shell.vue)', () => {
  test('renders the polaroid slot content', () => {
    const wrapper = mountShell({}, { polaroid: slotStub('polaroid-content') })
    expect(SlotProbe.in(wrapper, 'polaroid-content').exists).toBe(true)
  })

  test('renders the header slot content inside the header wrapper', () => {
    const wrapper = mountShell({}, { header: slotStub('header-content') })
    const header = wrapper.header
    expect(SlotProbe.in(header, 'header-content').exists).toBe(true)
  })

  test('renders the body slot content inside the body wrapper', () => {
    const wrapper = mountShell({}, { body: slotStub('body-content') })
    const body = wrapper.body
    expect(SlotProbe.in(body, 'body-content').exists).toBe(true)
  })

  test('applies the static shape classes on the body wrapper', () => {
    const wrapper = mountShell()
    const body = wrapper.body
    expect(body.classes()).toEqual(
      expect.arrayContaining(['cloud-top-[40px]', 'rounded-b-8', 'flex', 'flex-col'])
    )
  })

  test('merges body_class onto the body wrapper alongside the static shape classes', () => {
    const wrapper = mountShell({ body_class: 'bg-brown-300 dark:bg-stone-900' })
    const body = wrapper.body
    expect(body.classes()).toEqual(
      expect.arrayContaining(['cloud-top-[40px]', 'rounded-b-8', 'bg-brown-300'])
    )
  })

  test('omitting body_class does not error and still applies the static shape classes', () => {
    const wrapper = mountShell({})
    const body = wrapper.body
    expect(body.classes()).toContain('cloud-top-[40px]')
  })

  test('body wrapper stamps the constant data-station="panel"', () => {
    const wrapper = mountShell({})
    const body = wrapper.body
    expect(body.attributes('data-station')).toBe('panel')
  })
})
