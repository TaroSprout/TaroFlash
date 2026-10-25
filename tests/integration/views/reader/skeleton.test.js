import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import ReaderSkeleton from '@/views/reader/skeleton.vue'

let wrapper

afterEach(() => wrapper?.unmount())

async function mountIn(width) {
  const host = document.createElement('div')
  host.style.cssText = `width: ${width}px; --nav-height: 0px; --page-px: 0px`
  document.body.appendChild(host)
  wrapper = mount(ReaderSkeleton, { attachTo: host })
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  await flushPromises()
  return wrapper
}

describe('ReaderSkeleton', () => {
  test('wears the reader frame, so its viewport is the reader viewport', () => {
    wrapper = mount(ReaderSkeleton)

    expect(wrapper.find('[data-testid="reader-skeleton"]').classes()).toContain(
      'h-[calc(100dvh-var(--nav-height))]'
    )
  })

  test('draws nothing inside until its viewport is measured', () => {
    wrapper = mount(ReaderSkeleton)

    expect(wrapper.find('[data-testid="reader-skeleton__spread"]').exists()).toBe(false)
  })

  test('once measured, lays out a page with its band and the controls', async () => {
    await mountIn(400)

    const primary = wrapper.find('[data-testid="reader-skeleton__primary"]')
    expect(primary.element.style.width).toBe('400px')
    expect(primary.find('[data-testid="page-skeleton"]').exists()).toBe(true)
    expect(primary.find('[data-testid="band-skeleton"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="controls-skeleton"]').exists()).toBe(true)
  })
})
