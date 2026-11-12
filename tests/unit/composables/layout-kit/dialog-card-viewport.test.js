import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, inject, ref, h } from 'vue'

const { mockIsMobile } = vi.hoisted(() => {
  const mockIsMobile = { ref: null }
  return { mockIsMobile }
})

vi.mock('@/components/overlay/overlay-surface/downgrade', () => ({
  useSurfacePoint: vi.fn(() => mockIsMobile.ref)
}))

function withSetup(composable) {
  let result
  const app = createApp({
    setup() {
      result = composable()
      return () => {}
    }
  })
  app.mount(document.createElement('div'))
  return [result, app]
}

describe('dialog-card-viewport', () => {
  let app

  beforeEach(() => {
    mockIsMobile.ref = ref(false)
  })

  afterEach(() => {
    app?.unmount()
    app = undefined
  })

  describe('provideDialogCardViewport()', () => {
    test('viewport computed updates reactively when the point is crossed and uncrossed', async () => {
      const { provideDialogCardViewport } =
        await import('@/components/layout-kit/dialog-card/dialog-card-viewport')
      mockIsMobile.ref.value = false

      let viewport
      ;[viewport, app] = withSetup(() => provideDialogCardViewport('dialog-sm'))

      expect(viewport.value).toBe('desktop')
      mockIsMobile.ref.value = true
      expect(viewport.value).toBe('mobile')
      mockIsMobile.ref.value = false
      expect(viewport.value).toBe('desktop')
    })

    test.each(['dialog-sm', 'dialog-md', 'dialog-lg'])(
      'forwards the %s point to useSurfacePoint',
      async (point) => {
        const { useSurfacePoint } = await import('@/components/overlay/overlay-surface/downgrade')
        const { provideDialogCardViewport } =
          await import('@/components/layout-kit/dialog-card/dialog-card-viewport')

        ;[, app] = withSetup(() => provideDialogCardViewport(point))

        expect(useSurfacePoint).toHaveBeenCalledWith(point)
      }
    )

    test('return value is the same computed ref that is provided to descendants', async () => {
      const { provideDialogCardViewport, dialogCardViewportKey } =
        await import('@/components/layout-kit/dialog-card/dialog-card-viewport')
      mockIsMobile.ref.value = true

      let returnedViewport
      let injectedViewport

      const ChildComponent = {
        setup() {
          injectedViewport = inject(dialogCardViewportKey)
          return () => h('div')
        }
      }

      app = createApp({
        setup() {
          returnedViewport = provideDialogCardViewport('dialog-sm')
          return () => h(ChildComponent)
        }
      })
      app.mount(document.createElement('div'))

      expect(returnedViewport).toBe(injectedViewport)
      expect(returnedViewport.value).toBe('mobile')
    })
  })

  describe('useDialogCardViewport()', () => {
    test('injected viewport updates reactively when the point flips', async () => {
      const { provideDialogCardViewport, useDialogCardViewport } =
        await import('@/components/layout-kit/dialog-card/dialog-card-viewport')
      mockIsMobile.ref.value = false

      let injectedViewport
      const ChildComponent = {
        setup() {
          injectedViewport = useDialogCardViewport()
          return () => h('div')
        }
      }

      app = createApp({
        setup() {
          provideDialogCardViewport('dialog-sm')
          return () => h(ChildComponent)
        }
      })
      app.mount(document.createElement('div'))

      expect(injectedViewport.value).toBe('desktop')
      mockIsMobile.ref.value = true
      expect(injectedViewport.value).toBe('mobile')
    })
  })
})
