import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { mount } from '@vue/test-utils'
import { settleFrames } from '@tests/helpers/settle'

const RealResizeObserver = window.ResizeObserver

let observers
let observe_calls
let unobserve_calls
let measureColumn
let wrappers
let hosts

class SpyResizeObserver extends RealResizeObserver {
  observe(target, options) {
    observe_calls.push(target)
    observers.add(this)
    super.observe(target, options)
  }

  unobserve(target) {
    unobserve_calls.push(target)
    super.unobserve(target)
  }
}

function column(width, padding = '0') {
  const host = document.createElement('div')
  host.style.cssText = `width: ${width}px; padding: 0 ${padding}; box-sizing: content-box`
  document.body.appendChild(host)
  hosts.push(host)

  return host
}

function consume(el = shallowRef(null)) {
  const result = { el }
  const Consumer = defineComponent({
    setup() {
      result.width = measureColumn(el)
      return () => h('div')
    }
  })

  result.wrapper = mount(Consumer)
  wrappers.push(result.wrapper)

  return result
}

beforeEach(async () => {
  observers = new Set()
  observe_calls = []
  unobserve_calls = []
  wrappers = []
  hosts = []
  window.ResizeObserver = SpyResizeObserver
  vi.resetModules()
  ;({ measureColumn } = await import('@/layout-context/measurers/column'))
})

afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  hosts.forEach((host) => host.remove())
  window.ResizeObserver = RealResizeObserver
})

describe('measureColumn', () => {
  describe('measuring the element it is given', () => {
    test('reads the content width of the element itself', async () => {
      const { width } = consume(shallowRef(column(500)))
      await settleFrames()

      expect(width.value).toBe(500)
    })

    test('excludes the padding from the width', async () => {
      const { width } = consume(shallowRef(column(584, '16px')))
      await settleFrames()

      expect(width.value).toBe(584)
    })

    test('reads 0 and observes nothing while there is no element', async () => {
      const { width } = consume()
      await settleFrames()

      expect(width.value).toBe(0)
      expect(observe_calls).toHaveLength(0)
    })

    test('exposes the width read-only', async () => {
      const { width } = consume(shallowRef(column(300)))
      await settleFrames()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      width.value = 1
      warn.mockRestore()

      expect(width.value).toBe(300)
    })
  })

  describe('resizing', () => {
    test('follows the element when it resizes', async () => {
      const host = column(300)
      const { width } = consume(shallowRef(host))
      await settleFrames()

      host.style.width = '480px'
      await settleFrames()

      expect(width.value).toBe(480)
    })

    test('a resize does not move a sibling column', async () => {
      const a = column(300)
      const b = column(400)
      const first = consume(shallowRef(a))
      const second = consume(shallowRef(b))
      await settleFrames()

      a.style.width = '350px'
      await settleFrames()

      expect(first.width.value).toBe(350)
      expect(second.width.value).toBe(400)
    })
  })

  describe('the shared observer and refcount', () => {
    test('different elements share one ResizeObserver', async () => {
      const a = column(300)
      const b = column(400)

      consume(shallowRef(a))
      consume(shallowRef(b))
      await settleFrames()

      expect(observers.size).toBe(1)
      expect(observe_calls).toEqual([a, b])
    })

    test('consumers of one element observe it once and update together', async () => {
      const host = column(300)
      const first = consume(shallowRef(host))
      const second = consume(shallowRef(host))
      await settleFrames()

      host.style.width = '700px'
      await settleFrames()

      expect(observe_calls).toEqual([host])
      expect(first.width.value).toBe(700)
      expect(second.width.value).toBe(700)
    })

    test('the element is released only when its last consumer unmounts', async () => {
      const host = column(300)
      const first = consume(shallowRef(host))
      const second = consume(shallowRef(host))
      await settleFrames()

      first.wrapper.unmount()
      expect(unobserve_calls).toHaveLength(0)

      second.wrapper.unmount()
      expect(unobserve_calls).toEqual([host])
    })

    test('a released element is observed afresh by the next consumer', async () => {
      const host = column(300)
      const first = consume(shallowRef(host))
      await settleFrames()
      first.wrapper.unmount()
      consume(shallowRef(host))
      await settleFrames()

      expect(observe_calls).toEqual([host, host])
      expect(observers.size).toBe(1)
    })

    test('unmounting a consumer that never had an element releases nothing', async () => {
      const { wrapper } = consume()
      await settleFrames()
      wrapper.unmount()

      expect(unobserve_calls).toHaveLength(0)
    })
  })

  describe('swapping the host element', () => {
    test('releases the old element, claims the new one, and reads its width', async () => {
      const a = column(300)
      const b = column(450)
      const el = shallowRef(a)
      const { width } = consume(el)
      await settleFrames()
      expect(width.value).toBe(300)

      el.value = b
      await nextTick()
      await settleFrames()

      expect(unobserve_calls).toEqual([a])
      expect(observe_calls).toEqual([a, b])
      expect(width.value).toBe(450)
    })

    test('clearing the element releases it and reads 0', async () => {
      const a = column(300)
      const el = shallowRef(a)
      const { width } = consume(el)
      await settleFrames()

      el.value = null
      await settleFrames()

      expect(unobserve_calls).toEqual([a])
      expect(width.value).toBe(0)
    })

    test('a swap keeps an element another consumer still holds observed', async () => {
      const a = column(300)
      const b = column(450)
      const el = shallowRef(a)
      consume(el)
      consume(shallowRef(a))
      await settleFrames()

      el.value = b
      await settleFrames()

      expect(unobserve_calls).toHaveLength(0)
    })
  })
})
