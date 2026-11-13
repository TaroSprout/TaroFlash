import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { createApp, h, ref } from 'vue'
import { provideLayerContext, useLayerContext } from '@/overlay/context'

function makeContext(overrides = {}) {
  return {
    placement: ref('center'),
    entered: Promise.resolve(),
    close: vi.fn(),
    dismiss: vi.fn(),
    onCloseRequest: vi.fn(),
    ...overrides
  }
}

let app

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('layer context', () => {
  test('provideLayerContext returns the context it was given', () => {
    const context = makeContext()
    let provided

    app = createApp({
      setup() {
        provided = provideLayerContext(context)
        return () => null
      }
    })
    app.mount(document.createElement('div'))

    expect(provided).toBe(context)
  })

  test('a nested descendant reads the same context an ancestor provided', () => {
    const context = makeContext()
    let read

    const Child = {
      setup() {
        read = useLayerContext()
        return () => null
      }
    }

    app = createApp({
      setup() {
        provideLayerContext(context)
        return () => h(Child)
      }
    })
    app.mount(document.createElement('div'))

    expect(read).toBe(context)
  })

  test('useLayerContext throws outside a layer', () => {
    let thrown

    app = createApp({
      setup() {
        try {
          useLayerContext()
        } catch (error) {
          thrown = error
        }
        return () => null
      }
    })
    app.mount(document.createElement('div'))

    expect(thrown).toBeInstanceOf(Error)
    expect(thrown.message).toBe('useLayerContext must be called inside an overlay layer')
  })
})
