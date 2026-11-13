import { describe, test, expect, afterEach } from 'vite-plus/test'
import { createApp, h, ref } from 'vue'
import {
  dialogCardViewportKey,
  provideDialogCardViewport,
  useDialogCardViewport
} from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { LAYER_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

let app

function mountWithPlacement(placement, setup) {
  app = createApp({
    setup() {
      return setup()
    }
  })
  app.provide(LAYER_CONTEXT_KEY, makeOverlayContext({ placement }))
  app.mount(document.createElement('div'))
}

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('provideDialogCardViewport', () => {
  test('a sheet placement reads as mobile', () => {
    let viewport

    mountWithPlacement(ref('sheet'), () => {
      viewport = provideDialogCardViewport()
      return () => null
    })

    expect(viewport.value).toBe('mobile')
  })

  test.each(['center', 'anchored'])('a %s placement reads as desktop', (placement) => {
    let viewport

    mountWithPlacement(ref(placement), () => {
      viewport = provideDialogCardViewport()
      return () => null
    })

    expect(viewport.value).toBe('desktop')
  })

  test('the viewport follows the placement as it flips between sheet and centre', () => {
    const placement = ref('center')
    let viewport

    mountWithPlacement(placement, () => {
      viewport = provideDialogCardViewport()
      return () => null
    })

    placement.value = 'sheet'
    expect(viewport.value).toBe('mobile')
    placement.value = 'center'
    expect(viewport.value).toBe('desktop')
  })

  test('the returned computed is the same ref provided to descendants', () => {
    let returned
    let injected

    const Child = {
      setup() {
        injected = useDialogCardViewport()
        return () => h('div')
      }
    }

    mountWithPlacement(ref('sheet'), () => {
      returned = provideDialogCardViewport()
      return () => h(Child)
    })

    expect(injected).toBe(returned)
    expect(dialogCardViewportKey.description).toBe('dialog-card.viewport')
  })

  test('a descendant sees the viewport change when the placement flips', () => {
    const placement = ref('center')
    let injected

    const Child = {
      setup() {
        injected = useDialogCardViewport()
        return () => h('div')
      }
    }

    mountWithPlacement(placement, () => {
      provideDialogCardViewport()
      return () => h(Child)
    })

    expect(injected.value).toBe('desktop')
    placement.value = 'sheet'
    expect(injected.value).toBe('mobile')
  })
})
