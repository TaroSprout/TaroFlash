import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent } from 'vue'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

import { useOverlay } from '@/overlay/open'
import { useOverlayStore } from '@/overlay/stack'

const StubComponent = defineComponent({ setup: () => () => null })

describe('useOverlay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockEmitSfx.mockClear()
  })

  test('open adds a mounted layer carrying the component props', () => {
    const { open } = useOverlay()
    const store = useOverlayStore()

    open(StubComponent, { props: { foo: 'bar' } })

    expect(store.layers).toHaveLength(1)
    expect(store.layers[0].mount.props).toEqual({ foo: 'bar' })
  })

  test('open defaults to a centred modal with empty props that closes on esc, outside and close', async () => {
    const { open } = useOverlay()
    const store = useOverlayStore()

    open(StubComponent)
    const [layer] = store.layers

    expect(layer.weight).toBe('modal')
    expect(layer.placement).toBe('center')
    expect(layer.mount.props).toEqual({})
    expect([...layer.closes_on].sort((a, b) => a.localeCompare(b))).toEqual([
      'close',
      'esc',
      'outside'
    ])
    await store.requestClose(layer.id, 'scroll')
    expect(store.layers).toHaveLength(1)
  })

  test('open passes the placement option through to the layer', () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    const placement = { base: 'center', sheet_below: '208', full_bleed: true }

    open(StubComponent, { placement })

    expect(store.layers[0].placement).toEqual(placement)
  })

  test('open takes weight, closes_on and the opener from its options', () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    const opener = document.createElement('button')

    open(StubComponent, { weight: 'light', closes_on: ['scroll'], opener: () => opener })
    const [layer] = store.layers

    expect(layer.weight).toBe('light')
    expect([...layer.closes_on]).toEqual(['scroll'])
    expect(layer.opener()).toBe(opener)
  })

  test('with no opener given, the element focused at open time is the opener', () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    const trigger = document.createElement('button')
    document.body.appendChild(trigger)
    trigger.focus()

    open(StubComponent)

    expect(store.layers[0].opener()).toBe(trigger)
    trigger.remove()
  })

  test('with nothing focused the opener resolves to undefined', () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    document.activeElement?.blur()

    open(StubComponent)

    expect(store.layers[0].opener()).toBeUndefined()
  })

  test('result resolves with the outcome passed to close()', async () => {
    const { open } = useOverlay()
    const { result, close } = open(StubComponent)

    close('the-outcome')

    await expect(result).resolves.toBe('the-outcome')
  })

  test('close() removes the layer from the stack', () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    const { close } = open(StubComponent)

    close(undefined)

    expect(store.layers).toHaveLength(0)
  })

  test('result resolves when the layer is removed through the store directly', async () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    const { result } = open(StubComponent)

    store.remove(store.layers[0].id, 'removed')

    await expect(result).resolves.toBe('removed')
  })

  test('result resolves with undefined when the stack is torn down via closeAll', async () => {
    const { open, closeAll } = useOverlay()
    const { result } = open(StubComponent)

    closeAll()

    await expect(result).resolves.toBeUndefined()
  })

  test('open_sfx fires immediately on open', () => {
    const { open } = useOverlay()

    open(StubComponent, { open_sfx: 'dialog.open' })

    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open')
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
  })

  test('close_sfx does not fire until result settles', async () => {
    const { open } = useOverlay()
    const { result, close } = open(StubComponent, { close_sfx: 'dialog.close' })

    expect(mockEmitSfx).not.toHaveBeenCalled()

    close(undefined)
    await result

    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
  })

  test('close_sfx fires when the layer is settled via closeAll', async () => {
    const { open, closeAll } = useOverlay()
    const { result } = open(StubComponent, { close_sfx: 'dialog.close' })

    closeAll()
    await result

    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
  })

  test('neither sfx fires when omitted', async () => {
    const { open } = useOverlay()
    const { result, close } = open(StubComponent)

    close(undefined)
    await result

    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('a veto passed to open receives the reason and can block the close', async () => {
    const { open } = useOverlay()
    const store = useOverlayStore()
    const veto = vi.fn(() => false)
    open(StubComponent, { veto })

    await store.requestClose(store.layers[0].id, 'esc')

    expect(veto).toHaveBeenCalledWith('esc')
    expect(store.layers).toHaveLength(1)
  })

  test('two opens resolve their own result independently', async () => {
    const { open } = useOverlay()
    const first = open(StubComponent)
    const second = open(StubComponent)

    second.close('second-outcome')
    first.close('first-outcome')

    await expect(first.result).resolves.toBe('first-outcome')
    await expect(second.result).resolves.toBe('second-outcome')
  })
})
