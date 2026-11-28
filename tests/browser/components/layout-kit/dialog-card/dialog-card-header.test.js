import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { h, ref } from 'vue'
import DialogCardHeader from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function mountHeader(props = {}, viewport = 'desktop') {
  const host = document.createElement('div')
  host.style.setProperty('--dialog-px', '32px')
  host.style.setProperty('--header-height', '56px')
  document.body.append(host)

  const wrapper = mount(
    { render: () => h(DialogCardHeader, props) },
    {
      attachTo: host,
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn })],
        provide: {
          [dialogCardViewportKey]: ref(viewport),
          [OVERLAY_CONTEXT_KEY]: makeOverlayContext()
        }
      }
    }
  )
  mounted.push(wrapper)
  return getComputedStyle(wrapper.find('[data-testid="dialog-card-header"]').element)
}

describe('DialogCardHeader layout', () => {
  test('pads by the dialog inset on desktop', () => {
    const style = mountHeader({ title: 'x' }, 'desktop')

    expect(style.paddingLeft).toBe('32px')
    expect(style.paddingRight).toBe('32px')
    expect(style.paddingTop).toBe('32px')
  })

  test('takes the header height and no side padding on mobile', () => {
    const style = mountHeader({ title: 'x' }, 'mobile')

    expect(style.height).toBe('56px')
    expect(style.paddingLeft).toBe('0px')
    expect(style.paddingRight).toBe('0px')
  })

  test('stays in flow by default', () => {
    expect(mountHeader({ title: 'x' }).position).not.toBe('absolute')
  })

  test('floats out of flow when floating', () => {
    expect(mountHeader({ title: 'x', floating: true }).position).toBe('absolute')
  })
})
