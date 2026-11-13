import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useOverlayStore } from '@/stores/overlay-stack'

import { makeEntryInit, makeLayerInit } from '@tests/fixtures/overlay'

const makeEntry = makeEntryInit

function makeSurface() {
  const surface = document.createElement('div')
  const inner = document.createElement('button')
  surface.appendChild(inner)
  document.body.appendChild(surface)
  return { surface, inner }
}

describe('useOverlayStore layers', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
  })

  test('register adds a light layer that top reports and top_modal ignores', () => {
    const store = useOverlayStore()
    store.push(makeEntry('modal'))
    store.register(makeLayerInit('pop'))

    expect(store.top.id).toBe('pop')
    expect(store.top_modal.id).toBe('modal')
    expect(store.entries.map((entry) => entry.id)).toEqual(['modal'])
  })

  test('a light layer opened from inside another light layer records it as host', () => {
    const store = useOverlayStore()
    const { surface, inner } = makeSurface()
    store.register(makeLayerInit('menu', { surface: () => surface }))
    store.register(makeLayerInit('submenu', { opener: () => inner }))

    expect(store.layers.find((layer) => layer.id === 'submenu').host).toBe('menu')
  })

  test('a light layer opened from outside every layer has no host', () => {
    const store = useOverlayStore()
    const { surface } = makeSurface()
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    store.register(makeLayerInit('menu', { surface: () => surface }))
    store.register(makeLayerInit('other', { opener: () => outside }))

    const other = store.layers.find((layer) => layer.id === 'other')
    expect(store.layers.map((layer) => layer.id)).toContain('other')
    expect(other.host).toBeUndefined()
  })

  test('opening a light layer keeps its whole host chain open and displaces the rest', async () => {
    const store = useOverlayStore()
    const a = makeSurface()
    const b = makeSurface()
    const onClose = vi.fn()
    store.register(makeLayerInit('unrelated', { onClose }))
    store.register(makeLayerInit('a', { surface: () => a.surface }))
    store.register(makeLayerInit('b', { surface: () => b.surface, opener: () => a.inner }))
    store.register(makeLayerInit('c', { opener: () => b.inner }))
    await Promise.resolve()

    expect(store.layers.map((layer) => layer.id)).toEqual(['a', 'b', 'c'])
    expect(onClose).toHaveBeenCalledWith('displaced')
  })

  test('a sibling light layer under the same host closes with reason displaced when another opens', async () => {
    const store = useOverlayStore()
    const a = makeSurface()
    const onClose = vi.fn()
    store.register(makeLayerInit('a', { surface: () => a.surface }))
    store.register(makeLayerInit('sibling', { opener: () => a.inner, onClose }))
    store.register(makeLayerInit('b', { opener: () => a.inner }))
    await Promise.resolve()
    await Promise.resolve()

    expect(onClose).toHaveBeenCalledWith('displaced')
    expect(store.layers.map((layer) => layer.id)).toEqual(['a', 'b'])
  })

  test('a displaced light layer closes even when it does not list displaced', async () => {
    const store = useOverlayStore()
    store.register(makeLayerInit('pop', { closes_on: new Set(['esc']) }))
    store.register(makeLayerInit('next'))
    await Promise.resolve()

    expect(store.layers.map((layer) => layer.id)).toEqual(['next'])
  })

  test('opening a modal closes every light layer', async () => {
    const store = useOverlayStore()
    const onCloseA = vi.fn()
    const onCloseB = vi.fn()
    store.register(makeLayerInit('a', { onClose: onCloseA }))
    store.register(makeLayerInit('b', { onClose: onCloseB }))

    store.push(makeEntry('modal'))
    await Promise.resolve()
    await Promise.resolve()

    expect(onCloseA).toHaveBeenCalledWith('displaced')
    expect(onCloseB).toHaveBeenCalledWith('displaced')
    expect(store.layers.map((layer) => layer.id)).toEqual(['modal'])
    expect(store.top_modal.id).toBe('modal')
  })

  test('opening a modal leaves an earlier modal open', async () => {
    const store = useOverlayStore()
    store.push(makeEntry('first'))
    store.push(makeEntry('second'))
    await Promise.resolve()

    expect(store.entries.map((entry) => entry.id)).toEqual(['first', 'second'])
  })

  test('requestClose refuses a reason the layer does not list', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    store.register(makeLayerInit('pop', { closes_on: new Set(['esc']), onClose }))

    await store.requestClose('pop', 'outside')

    expect(store.layers).toHaveLength(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('requestClose removes a layer for a listed reason and hands onClose that reason', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    store.register(makeLayerInit('pop', { closes_on: new Set(['pick']), onClose }))

    await store.requestClose('pop', 'pick')

    expect(store.layers).toHaveLength(0)
    expect(onClose).toHaveBeenCalledWith('pick')
  })

  test('requestClose on an unknown id does nothing', async () => {
    const store = useOverlayStore()
    store.register(makeLayerInit('pop'))

    await store.requestClose('missing', 'esc')

    expect(store.layers).toHaveLength(1)
  })

  test('a synchronous veto receives the reason and blocks the close on false', async () => {
    const store = useOverlayStore()
    const veto = vi.fn(() => false)
    store.register(makeLayerInit('pop', { veto }))

    await store.requestClose('pop', 'esc')

    expect(veto).toHaveBeenCalledWith('esc')
    expect(store.layers).toHaveLength(1)
  })

  test('a synchronous veto returning true lets the close through', async () => {
    const store = useOverlayStore()
    store.register(makeLayerInit('pop', { veto: () => true }))

    await store.requestClose('pop', 'esc')

    expect(store.layers).toHaveLength(0)
  })

  test('an async veto receives the reason and the close waits for it', async () => {
    const store = useOverlayStore()
    let resolve
    const veto = vi.fn(
      () =>
        new Promise((done) => {
          resolve = done
        })
    )
    store.register(makeLayerInit('pop', { veto }))

    const closing = store.requestClose('pop', 'outside')
    expect(veto).toHaveBeenCalledWith('outside')
    expect(store.layers).toHaveLength(1)

    resolve(true)
    await closing

    expect(store.layers).toHaveLength(0)
  })

  test('an async veto resolving false keeps the layer open', async () => {
    const store = useOverlayStore()
    store.register(makeLayerInit('pop', { veto: () => Promise.resolve(false) }))

    await store.requestClose('pop', 'esc')

    expect(store.layers).toHaveLength(1)
  })

  test('requestClose on an entry settles it and reports the reason to onClose', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    const entry = makeEntry('modal', { onClose })
    store.push(entry)

    await store.requestClose('modal', 'esc')

    expect(entry.settle).toHaveBeenCalledWith(undefined)
    expect(onClose).toHaveBeenCalledWith('esc')
  })

  test('remove defaults the reason handed to onClose to close', () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    store.register(makeLayerInit('pop', { onClose }))

    store.remove('pop')

    expect(onClose).toHaveBeenCalledWith('close')
  })

  test('the requestClose handle on a stored layer routes through the veto pipeline', async () => {
    const store = useOverlayStore()
    store.register(makeLayerInit('pop'))

    store.layers[0].requestClose('esc')
    await Promise.resolve()

    expect(store.layers).toHaveLength(0)
  })

  test('closeAll closes light layers and entries alike, notifying onClose with close', () => {
    const store = useOverlayStore()
    const onCloseLight = vi.fn()
    const entry = makeEntry('modal')
    store.push(entry)
    store.register(makeLayerInit('pop', { onClose: onCloseLight }))

    store.closeAll()

    expect(onCloseLight).toHaveBeenCalledWith('close')
    expect(entry.settle).toHaveBeenCalledWith(undefined)
    expect(store.layers).toHaveLength(0)
  })
})

describe('useOverlayStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('starts with an empty entries list and an undefined top', () => {
    const store = useOverlayStore()
    expect(store.entries).toEqual([])
    expect(store.top).toBeUndefined()
  })

  test('push appends an entry and top tracks the most recently pushed one', () => {
    const store = useOverlayStore()
    const a = makeEntry('a')
    const b = makeEntry('b')

    store.push(a)
    expect(store.top.id).toBe('a')

    store.push(b)
    expect(store.top.id).toBe('b')
    expect(store.entries).toHaveLength(2)
  })

  test('remove settles the entry with the given outcome and drops it from entries', () => {
    const store = useOverlayStore()
    const entry = makeEntry('a')
    store.push(entry)

    store.remove('a', 'the-outcome')

    expect(entry.settle).toHaveBeenCalledWith('the-outcome')
    expect(store.entries).toHaveLength(0)
  })

  test('remove with no outcome settles with undefined', () => {
    const store = useOverlayStore()
    const entry = makeEntry('a')
    store.push(entry)

    store.remove('a')

    expect(entry.settle).toHaveBeenCalledWith(undefined)
  })

  test('remove is a no-op for an id that is not on the stack', () => {
    const store = useOverlayStore()
    const entry = makeEntry('a')
    store.push(entry)

    store.remove('missing')

    expect(entry.settle).not.toHaveBeenCalled()
    expect(store.entries).toHaveLength(1)
  })

  test('closeAll settles every entry with undefined and empties the stack', () => {
    const store = useOverlayStore()
    const a = makeEntry('a')
    const b = makeEntry('b')
    store.push(a)
    store.push(b)

    store.closeAll()

    expect(a.settle).toHaveBeenCalledWith(undefined)
    expect(b.settle).toHaveBeenCalledWith(undefined)
    expect(store.entries).toHaveLength(0)
  })

  test('closeAll on an empty stack settles nothing and stays empty', () => {
    const store = useOverlayStore()
    store.closeAll()
    expect(store.entries).toHaveLength(0)
  })

  // ── push must not deep-reactive-wrap props ─────────────────────
  // Pinia's `entries` is a `reactive()` array — without `markRaw` on the
  // pushed props bundle, storing it deep-wraps every nested object,
  // including a ref-carrying bundle like mobile-editor's `api`. Vue
  // auto-unwraps a ref the moment it's read as a property of a reactive
  // proxy, so a consumer reading `entry.props.api.cards.value` would get
  // `undefined` — the ref has already collapsed into its raw array value at
  // store-write time, before any consumer even runs.

  test('push keeps a ref nested inside props live — reading it after push resolves through the same ref, not a snapshot', () => {
    const store = useOverlayStore()
    const cards = ref(['a', 'b'])
    const api = { cards }
    const entry = makeEntry('a', { props: { api } })

    store.push(entry)

    const stored_cards = store.entries[0].props.api.cards
    expect(stored_cards).toBe(cards)
    expect(stored_cards.value).toEqual(['a', 'b'])

    cards.value = ['a', 'b', 'c']
    expect(store.entries[0].props.api.cards.value).toEqual(['a', 'b', 'c'])
  })
})
