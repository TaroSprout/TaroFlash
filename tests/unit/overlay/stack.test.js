import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { setActivePinia, createPinia } from 'pinia'
import { useOverlayStore } from '@/overlay/stack'
import { sessionEvents } from '@/stores/session'
import { mountElement } from '@tests/fixtures/dom'
import { makeLayerInit, makeModalInit } from '@tests/fixtures/overlay'

let store

beforeEach(() => {
  setActivePinia(createPinia())
  store = useOverlayStore()
  document.body.innerHTML = ''
})

afterEach(() => {
  store.$dispose()
})

describe('overlay stack add', () => {
  test('seq grows with each layer added, in paint order', () => {
    const a = store.add(makeLayerInit('a'))
    const b = store.add(makeModalInit('b'))

    expect(b.seq).toBeGreaterThan(a.seq)
    expect(store.top.id).toBe('b')
  })

  test('top_modal is the newest modal even under a light layer', () => {
    store.add(makeModalInit('m1'))
    store.add(makeModalInit('m2'))
    store.add(makeLayerInit('pop'))

    expect(store.top.id).toBe('pop')
    expect(store.top_modal.id).toBe('m2')
  })

  test('top_modal is undefined with only light layers', () => {
    store.add(makeLayerInit('pop'))

    expect(store.top_modal).toBeUndefined()
  })

  test('mounted holds only the layers opened with a mount', () => {
    store.add(makeLayerInit('declared'))
    store.add(makeModalInit('opened'))

    expect(store.mounted.map((layer) => layer.id)).toEqual(['opened'])
  })

  test('markEntered resolves the layer entered promise', async () => {
    const layer = store.add(makeModalInit('a'))

    layer.markEntered()

    await expect(layer.entered).resolves.toBeUndefined()
  })

  test('find returns the layer for an id and undefined otherwise', () => {
    store.add(makeLayerInit('a'))

    expect(store.find('a').id).toBe('a')
    expect(store.find('nope')).toBeUndefined()
    expect(store.find(undefined)).toBeUndefined()
  })

  test('the layer requestClose closes it through the store', async () => {
    const onClose = vi.fn()
    const layer = store.add(makeLayerInit('a', { onClose }))

    layer.requestClose('outside')
    await Promise.resolve()

    expect(onClose).toHaveBeenCalledWith('outside')
    expect(store.layers).toHaveLength(0)
  })
})

describe('overlay stack displacement and host chain', () => {
  test('a new light layer displaces an unrelated light layer', async () => {
    const onClose = vi.fn()
    store.add(makeLayerInit('old', { onClose }))

    store.add(makeLayerInit('next'))
    await Promise.resolve()

    expect(onClose).toHaveBeenCalledWith('displaced')
    expect(store.layers.map((layer) => layer.id)).toEqual(['next'])
  })

  test('displacement closes a light layer even when it does not list displaced', async () => {
    store.add(makeLayerInit('old', { closes_on: new Set(['esc']) }))

    store.add(makeLayerInit('next'))
    await Promise.resolve()

    expect(store.layers.map((layer) => layer.id)).toEqual(['next'])
  })

  test('a modal layer is never displaced by a light layer', async () => {
    store.add(makeModalInit('modal'))

    store.add(makeLayerInit('pop'))
    await Promise.resolve()

    expect(store.layers.map((layer) => layer.id)).toEqual(['modal', 'pop'])
  })

  test('a modal added while a light layer is open displaces that light layer', async () => {
    store.add(makeLayerInit('pop'))

    store.add(makeModalInit('modal'))
    await Promise.resolve()

    expect(store.layers.map((layer) => layer.id)).toEqual(['modal'])
  })

  test('a light layer opened from inside another keeps it, recording it as host', async () => {
    const host = store.add(makeLayerInit('host'))
    const inner = document.createElement('button')
    const surface = mountElement()
    surface.appendChild(inner)
    store.setSurface('host', surface)

    const child = store.add(makeLayerInit('child', { opener: () => inner }))
    await Promise.resolve()

    expect(child.host).toBe(host.id)
    expect(store.layers.map((layer) => layer.id)).toEqual(['host', 'child'])
  })

  test('the whole host chain survives while a sibling branch is displaced', async () => {
    const onCloseSibling = vi.fn()
    const a_inner = document.createElement('button')
    const a_surface = mountElement()
    a_surface.appendChild(a_inner)
    const b_inner = document.createElement('button')
    const b_surface = mountElement()
    b_surface.appendChild(b_inner)
    store.add(makeLayerInit('unrelated', { onClose: onCloseSibling }))
    store.add(makeLayerInit('a'))
    store.setSurface('a', a_surface)
    store.add(makeLayerInit('b', { opener: () => a_inner }))
    store.setSurface('b', b_surface)
    await Promise.resolve()

    store.add(makeLayerInit('c', { opener: () => b_inner }))
    await Promise.resolve()

    expect(onCloseSibling).toHaveBeenCalledWith('displaced')
    expect(store.layers.map((layer) => layer.id)).toEqual(['a', 'b', 'c'])
  })

  test('a light layer whose opener sits in no layer has no host', () => {
    const outside = mountElement()

    const layer = store.add(makeLayerInit('pop', { opener: () => outside }))

    expect(layer.host).toBeUndefined()
  })

  test('a light layer whose opener resolves to nothing has no host', () => {
    const layer = store.add(makeLayerInit('pop', { opener: () => undefined }))

    expect(layer.host).toBeUndefined()
  })

  test('a modal inside a light layer does not take it as host', () => {
    const inner = document.createElement('button')
    const surface = mountElement()
    surface.appendChild(inner)
    store.add(makeLayerInit('pop'))
    store.setSurface('pop', surface)

    const modal = store.add(makeModalInit('modal', { opener: () => inner }))

    expect(modal.host).toBeUndefined()
  })
})

describe('overlay stack setSurface', () => {
  test('setSurface records the element and clearing it removes it', () => {
    const layer = store.add(makeLayerInit('a'))
    const el = mountElement()

    store.setSurface('a', el)
    expect(layer.surface).toBe(el)

    store.setSurface('a', undefined)
    expect(store.find('a').surface).toBeUndefined()
  })

  test('setSurface for an unknown id is a no-op', () => {
    expect(() => store.setSurface('ghost', mountElement())).not.toThrow()
  })
})

describe('overlay stack veto and requestClose', () => {
  test('a reason the layer does not list leaves it open', async () => {
    const onClose = vi.fn()
    store.add(makeLayerInit('a', { closes_on: new Set(['esc']), onClose }))

    await store.requestClose('a', 'outside')

    expect(store.layers).toHaveLength(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('a listed reason closes the layer and reports the reason', async () => {
    const onClose = vi.fn()
    store.add(makeLayerInit('a', { onClose }))

    await store.requestClose('a', 'esc')

    expect(store.layers).toHaveLength(0)
    expect(onClose).toHaveBeenCalledWith('esc')
  })

  test('a veto returning false keeps the layer open and receives the reason', async () => {
    const veto = vi.fn(() => false)
    store.add(makeLayerInit('a', { veto }))

    await store.requestClose('a', 'esc')

    expect(veto).toHaveBeenCalledWith('esc')
    expect(store.layers).toHaveLength(1)
  })

  test('an async veto resolving true lets the close through', async () => {
    store.add(makeLayerInit('a', { veto: () => Promise.resolve(true) }))

    await store.requestClose('a', 'esc')

    expect(store.layers).toHaveLength(0)
  })

  test('an async veto resolving false keeps the layer open', async () => {
    store.add(makeLayerInit('a', { veto: () => Promise.resolve(false) }))

    await store.requestClose('a', 'esc')

    expect(store.layers).toHaveLength(1)
  })

  test('a veto swapped in on the record after add is the one consulted', async () => {
    const layer = store.add(makeLayerInit('a'))
    layer.veto = () => false

    await store.requestClose('a', 'esc')

    expect(store.layers).toHaveLength(1)
  })

  test('requestClose for an unknown id does nothing', async () => {
    await expect(store.requestClose('ghost', 'esc')).resolves.toBeUndefined()
  })
})

describe('overlay stack remove and settle', () => {
  test('remove settles the mount with the outcome and reports reason close', () => {
    const settle = vi.fn()
    const onClose = vi.fn()
    store.add(makeModalInit('a', { mount: { component: {}, props: {}, settle }, onClose }))

    store.remove('a', 'done')

    expect(settle).toHaveBeenCalledWith('done')
    expect(onClose).toHaveBeenCalledWith('close')
    expect(store.layers).toHaveLength(0)
  })

  test('remove passes an explicit reason to onClose', () => {
    const onClose = vi.fn()
    store.add(makeLayerInit('a', { onClose }))

    store.remove('a', undefined, 'scroll')

    expect(onClose).toHaveBeenCalledWith('scroll')
  })

  test('remove of an unknown id changes nothing', () => {
    store.add(makeLayerInit('a'))

    store.remove('ghost')

    expect(store.layers).toHaveLength(1)
  })

  test('removing a declared layer with no mount does not throw', () => {
    store.add(makeLayerInit('a'))

    expect(() => store.remove('a')).not.toThrow()
  })
})

describe('overlay stack closeAll', () => {
  test('closeAll empties the stack, settling mounts with undefined and reporting close', () => {
    const settle = vi.fn()
    const onClose = vi.fn()
    store.add(makeModalInit('a', { mount: { component: {}, props: {}, settle } }))
    store.add(makeLayerInit('b', { onClose }))

    store.closeAll()

    expect(store.layers).toHaveLength(0)
    expect(settle).toHaveBeenCalledWith(undefined)
    expect(onClose).toHaveBeenCalledWith('close')
  })

  test('closeAll settles then reports close for each layer, in stack order', () => {
    const calls = []
    const settleA = vi.fn(() => calls.push('settle-a'))
    const settleB = vi.fn(() => calls.push('settle-b'))
    const onCloseA = vi.fn(() => calls.push('close-a'))
    const onCloseB = vi.fn(() => calls.push('close-b'))
    store.add(
      makeModalInit('a', {
        onClose: onCloseA,
        mount: { component: {}, props: {}, settle: settleA }
      })
    )
    store.add(
      makeModalInit('b', {
        onClose: onCloseB,
        mount: { component: {}, props: {}, settle: settleB }
      })
    )

    store.closeAll()

    expect(calls).toEqual(['settle-a', 'close-a', 'settle-b', 'close-b'])
  })

  test('closeAll on an empty stack does nothing', () => {
    expect(() => store.closeAll()).not.toThrow()
  })
})

describe('overlay stack session events', () => {
  test.each([
    ['signedIn', sessionEvents.signedIn],
    ['reset', sessionEvents.reset]
  ])('%s closes every open layer, settling mounts with undefined', (_name, event) => {
    const settle = vi.fn()
    const onClose = vi.fn()
    store.add(makeModalInit('a', { mount: { component: {}, props: {}, settle } }))
    store.add(makeLayerInit('b', { onClose }))

    event.emit()

    expect(store.layers).toHaveLength(0)
    expect(settle).toHaveBeenCalledWith(undefined)
    expect(onClose).toHaveBeenCalledWith('close')
  })

  test.each([
    ['signedIn', sessionEvents.signedIn],
    ['reset', sessionEvents.reset]
  ])('%s no longer touches a disposed store', (_name, event) => {
    const onClose = vi.fn()
    store.add(makeLayerInit('a', { onClose }))

    store.$dispose()
    event.emit()

    expect(onClose).not.toHaveBeenCalled()
    expect(store.layers).toHaveLength(1)
  })

  test('a store built after another was disposed is the only one an event reaches', () => {
    const staleClose = vi.fn()
    store.add(makeLayerInit('stale', { onClose: staleClose }))
    store.$dispose()
    setActivePinia(createPinia())
    store = useOverlayStore()
    const freshClose = vi.fn()
    store.add(makeLayerInit('fresh', { onClose: freshClose }))

    sessionEvents.reset.emit()

    expect(freshClose).toHaveBeenCalledOnce()
    expect(staleClose).not.toHaveBeenCalled()
  })
})

describe('overlay stack mount props', () => {
  test('an open layer keeps the props it opened with, frozen against later changes', () => {
    const props = { deck_id: 'deck-1' }
    const layer = store.add(
      makeModalInit('a', { mount: { component: {}, props, settle: vi.fn() } })
    )

    props.deck_id = 'deck-2'

    expect(layer.mount.props).toEqual({ deck_id: 'deck-1' })
    expect(Object.isFrozen(layer.mount.props)).toBe(true)
    expect(() => {
      layer.mount.props.deck_id = 'deck-3'
    }).toThrow(TypeError)
  })
})
