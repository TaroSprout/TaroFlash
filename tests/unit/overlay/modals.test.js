import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent } from 'vue'
import { flushPromises } from '@vue/test-utils'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

import { installModals, openModal, preloadModal, preloadModals } from '@/overlay/modals'
import { useOverlayStore } from '@/overlay/stack'

const StubComponent = defineComponent({ setup: () => () => null })
const OtherComponent = defineComponent({ setup: () => () => null })

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function makeEntry(overrides = {}) {
  return {
    load: vi.fn(() => Promise.resolve(StubComponent)),
    placement: { base: 'center', sheet_below: '160x160' },
    open_sfx: 'dialog.open',
    close_sfx: 'dialog.close',
    ...overrides
  }
}

describe('openModal', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockEmitSfx.mockClear()
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  test('throws in dev when no modal table was installed', async () => {
    vi.resetModules()
    const fresh = await import('@/overlay/modals')

    expect(() => fresh.openModal('settings')).toThrow('installModals')
  })

  test('an unloaded key waits for its loader before adding the layer', async () => {
    const load = deferred()
    installModals({ demo: makeEntry({ load: () => load.promise }) })
    const store = useOverlayStore()

    openModal('demo', { deck_ids: [1] })
    await flushPromises()
    expect(store.layers).toHaveLength(0)

    load.resolve(StubComponent)
    await flushPromises()

    expect(store.layers).toHaveLength(1)
    expect(store.layers[0].mount.component).toBe(StubComponent)
    expect(store.layers[0].mount.props).toEqual({ deck_ids: [1] })
  })

  test('a preloaded key adds its layer in the same tick', async () => {
    installModals({ demo: makeEntry() })
    const store = useOverlayStore()
    await preloadModal('demo')

    openModal('demo')

    expect(store.layers).toHaveLength(1)
  })

  test('opens with the entry placement and empty props when none are passed', async () => {
    const placement = { base: 'center', sheet_below: '224x208' }
    installModals({ demo: makeEntry({ placement }) })
    const store = useOverlayStore()
    await preloadModal('demo')

    openModal('demo')

    expect(store.layers[0].placement).toEqual(placement)
    expect(store.layers[0].mount.props).toEqual({})
  })

  test('plays the entry open sound on open and its close sound once the modal settles', async () => {
    installModals({ demo: makeEntry({ open_sfx: 'dialog.open-chime' }) })
    const store = useOverlayStore()
    await preloadModal('demo')

    const result = openModal('demo')
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
    expect(mockEmitSfx).toHaveBeenLastCalledWith('dialog.open-chime')

    store.remove(store.layers[0].id)
    await result

    expect(mockEmitSfx).toHaveBeenCalledTimes(2)
    expect(mockEmitSfx).toHaveBeenLastCalledWith('dialog.close')
  })

  test('an entry without sounds plays none', async () => {
    installModals({ demo: makeEntry({ open_sfx: undefined, close_sfx: undefined }) })
    const store = useOverlayStore()
    await preloadModal('demo')

    const result = openModal('demo')
    store.remove(store.layers[0].id)
    await result

    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('resolves to the outcome the modal closes with', async () => {
    installModals({ demo: makeEntry() })
    const store = useOverlayStore()
    await preloadModal('demo')

    const result = openModal('demo')
    store.remove(store.layers[0].id, { id: 9 })

    await expect(result).resolves.toEqual({ id: 9 })
  })

  test('returns focus to the element focused at call time, not when the loader finished', async () => {
    const load = deferred()
    installModals({ demo: makeEntry({ load: () => load.promise }) })
    const store = useOverlayStore()
    const trigger = document.createElement('button')
    const other = document.createElement('button')
    document.body.append(trigger, other)
    trigger.focus()

    openModal('demo')
    other.focus()
    load.resolve(StubComponent)
    await flushPromises()

    expect(store.layers[0].opener()).toBe(trigger)
  })
})

describe('preloadModal', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('calls each loader once however many times the key is preloaded or opened', async () => {
    const entry = makeEntry()
    installModals({ demo: entry })

    await Promise.all([preloadModal('demo'), preloadModal('demo')])
    openModal('demo')

    expect(entry.load).toHaveBeenCalledTimes(1)
  })

  test('a failed load rejects and lets the next attempt retry the loader', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('chunk failed'))
      .mockResolvedValueOnce(StubComponent)
    installModals({ demo: makeEntry({ load }) })

    await expect(preloadModal('demo')).rejects.toThrow('chunk failed')
    await expect(preloadModal('demo')).resolves.toBe(StubComponent)

    expect(load).toHaveBeenCalledTimes(2)
  })

  test('preloadModals loads every named key', async () => {
    installModals({
      first: makeEntry(),
      second: makeEntry({ load: () => Promise.resolve(OtherComponent) })
    })

    await expect(preloadModals(['first', 'second'])).resolves.toEqual([
      StubComponent,
      OtherComponent
    ])
  })

  test('reinstalling the table drops previously loaded components', async () => {
    const first = makeEntry()
    installModals({ demo: first })
    await preloadModal('demo')

    const second = makeEntry({ load: vi.fn(() => Promise.resolve(OtherComponent)) })
    installModals({ demo: second })

    await expect(preloadModal('demo')).resolves.toBe(OtherComponent)
    expect(second.load).toHaveBeenCalledTimes(1)
  })
})
