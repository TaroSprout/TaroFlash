import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { ref } from 'vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header'

enableAutoUnmount(afterEach)

function headerOptions(props = {}, viewport = 'desktop') {
  const host = document.createElement('div')
  host.style.setProperty('--dialog-px', '32px')
  host.style.setProperty('--header-height', '56px')
  document.body.append(host)

  return {
    props,
    attachTo: host,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide: {
        [dialogCardViewportKey]: ref(viewport),
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext()
      }
    }
  }
}

describe('DialogCardHeader layout', () => {
  test('pads by the dialog inset on desktop', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x' }, 'desktop'))
    const style = getComputedStyle(header.root.element)

    expect(style.paddingLeft).toBe('32px')
    expect(style.paddingRight).toBe('32px')
    expect(style.paddingTop).toBe('32px')
  })

  test('takes the header height and no side padding on mobile', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x' }, 'mobile'))
    const style = getComputedStyle(header.root.element)

    expect(style.height).toBe('56px')
    expect(style.paddingLeft).toBe('0px')
    expect(style.paddingRight).toBe('0px')
  })

  test('stays in flow by default', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x' }))
    expect(getComputedStyle(header.root.element).position).not.toBe('absolute')
  })

  test('floats out of flow when floating', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x', floating: true }))
    expect(getComputedStyle(header.root.element).position).toBe('absolute')
  })
})
