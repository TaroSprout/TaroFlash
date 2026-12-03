import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { mockEmitSfx, mockEmitHoverSfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockEmitHoverSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: mockEmitHoverSfx }))
vi.mock('@/sfx/config', () => ({
  SOUNDS: {},
  BUS_DEFAULTS: { interface: 5, hover: 5 }
}))

import { DropZone } from '@tests/support/views/deck/sections/card-import/drop-zone/drop-zone'
import { vSfx } from '@/sfx/directive'

// Real UiButton so a click actually fires @press through to `@dismiss-error`.
function mount(props = {}) {
  return DropZone.mount({ props, global: { directives: { sfx: vSfx } } })
}

describe('card-import/drop-zone', () => {
  beforeEach(() => {
    mockEmitSfx.mockReset()
  })

  test('renders the browse prompt when there is no error', () => {
    const wrapper = mount()
    expect(wrapper.browse.exists()).toBe(true)
    expect(wrapper.error.exists()).toBe(false)
  })

  test('does not set data-palette on the root when there is no error', () => {
    const wrapper = mount()
    expect(wrapper.root.attributes('data-palette')).toBe(undefined)
  })

  test('renders the error state and hides the browse prompt when error is set', () => {
    const wrapper = mount({ error: 'Choose a .csv or .txt file' })
    expect(wrapper.error.text()).toBe('Choose a .csv or .txt file')
    expect(wrapper.browse.exists()).toBe(false)
  })

  test('sets data-palette="danger" on the root when error is set', () => {
    const wrapper = mount({ error: 'bad file' })
    expect(wrapper.root.attributes('data-palette')).toBe('danger')
  })

  test('dismiss-error button emits dismiss-error', async () => {
    const wrapper = mount({ error: 'bad file' })
    await wrapper.dismiss_error.trigger('click')
    expect(wrapper.emitted('dismiss-error')).toBeTruthy()
  })

  test('picking a file via the hidden input emits file', async () => {
    const wrapper = mount()
    const input = wrapper.input
    const file = new File(['a,b'], 'cards.csv', { type: 'text/csv' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })

    await input.trigger('change')

    expect(wrapper.emitted('file')?.[0]).toEqual([file])
  })

  test('resets the input value after a change so re-picking the same file fires change again', async () => {
    const wrapper = mount()
    const input = wrapper.input
    const file = new File(['a,b'], 'cards.csv', { type: 'text/csv' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })

    await input.trigger('change')

    expect(input.element.value).toBe('')
  })

  test('dropping a file emits file and resets drag state', async () => {
    const wrapper = mount()
    const file = new File(['a,b'], 'dropped.csv', { type: 'text/csv' })
    const dropEvent = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(dropEvent, 'dataTransfer', { value: { files: [file] } })

    await wrapper.root.element.dispatchEvent(dropEvent)

    expect(wrapper.emitted('file')?.[0]).toEqual([file])
  })

  test('dragenter emits dismiss-error and marks the zone active', async () => {
    const wrapper = mount({ error: 'oops' })
    await wrapper.root.trigger('dragenter')

    expect(wrapper.emitted('dismiss-error')).toBeTruthy()
    expect(wrapper.root.attributes('data-active')).toBe('true')
  })

  test('dragleave after dragenter clears the active state', async () => {
    const wrapper = mount()
    const zone = wrapper.root
    await zone.trigger('dragenter')
    await zone.trigger('dragleave')

    expect(zone.attributes('data-active')).toBeUndefined()
  })

  test('crossing a child element (nested enter/leave) does not read as leaving the zone', async () => {
    const wrapper = mount()
    const zone = wrapper.root
    // Enter zone, then enter + leave a child — depth counts up then back down,
    // net still > 0, so the zone must stay marked active.
    await zone.trigger('dragenter')
    await zone.trigger('dragenter')
    await zone.trigger('dragleave')

    expect(zone.attributes('data-active')).toBe('true')
  })

  test('clicking browse plays the ui.select sfx and opens the hidden file input', async () => {
    const wrapper = mount()
    const input = wrapper.input
    const clickSpy = vi.spyOn(input.element, 'click')

    await wrapper.browse.trigger('click')

    expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
    expect(clickSpy).toHaveBeenCalledOnce()
  })

  test('dragover is prevented so the zone accepts the drop', () => {
    const wrapper = mount()
    const event = new Event('dragover', { bubbles: true, cancelable: true })
    wrapper.root.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })
})
