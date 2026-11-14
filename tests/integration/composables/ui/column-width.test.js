import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, ref, Teleport } from 'vue'
import { mount } from '@vue/test-utils'
import { settleFrames } from '@tests/helpers/settle'
import { COLUMN_TOKENS } from '@/utils/width-lines'

const RealResizeObserver = window.ResizeObserver

let observers
let observe_calls
let unobserve_calls
let useColumnWidth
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

function addHost(parent, attrs = {}) {
  const host = document.createElement('div')

  for (const [key, value] of Object.entries(attrs)) host.setAttribute(key, value)

  parent.appendChild(host)

  return host
}

function container(width, column = 'content', padding = '0') {
  const host = addHost(document.body, { 'data-column': column })
  host.style.cssText = `width: ${width}px; padding: 0 ${padding}; box-sizing: content-box`
  hosts.push(host)

  return host
}

function consume(parent, column = 'content') {
  const result = {}
  const Consumer = defineComponent({
    setup() {
      const el = ref(null)
      result.api = useColumnWidth(el, column)

      return () => h('div', { ref: el, 'data-testid': 'column-width__consumer' })
    }
  })

  const wrapper = mount(Consumer, { attachTo: addHost(parent) })
  wrappers.push(wrapper)
  result.wrapper = wrapper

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
  ;({ useColumnWidth } = await import('@/composables/ui/column-width'))
})

afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  hosts.forEach((host) => host.remove())
  window.ResizeObserver = RealResizeObserver
})

describe('useColumnWidth', () => {
  describe('resolving the container', () => {
    test('reads the content width of the nearest data-column ancestor', async () => {
      const outer = container(900)
      const inner = addHost(outer, { 'data-column': 'content' })
      inner.style.width = '500px'

      const { api } = consume(inner)
      await settleFrames()

      expect(api.width.value).toBe(500)
    })

    test('subtracts the container padding from the measured width', async () => {
      const host = container(584, 'content', '16px')

      const { api } = consume(host)
      await settleFrames()

      expect(api.width.value).toBe(584)
    })

    test('skips ancestors that carry a different column name', async () => {
      const outer = container(700, 'reader')
      const dialog = addHost(outer, { 'data-column': 'dialog' })
      dialog.style.width = '300px'

      const { api } = consume(dialog, 'reader')
      await settleFrames()

      expect(api.width.value).toBe(700)
    })

    test('reads 0 when no ancestor carries the column', async () => {
      const host = addHost(document.body)
      hosts.push(host)

      const { api } = consume(host)
      await settleFrames()

      expect(api.width.value).toBe(0)
      expect(observe_calls).toHaveLength(0)
    })

    test('resolves a teleported element against the container it lands in', async () => {
      const outside = addHost(document.body)
      const target = container(640)
      hosts.push(outside)

      const result = {}
      const Teleported = defineComponent({
        setup() {
          const el = ref(null)
          result.api = useColumnWidth(el, 'content')

          return () => h(Teleport, { to: target }, [h('div', { ref: el })])
        }
      })
      wrappers.push(mount(Teleported, { attachTo: outside }))
      await settleFrames()

      expect(result.api.width.value).toBe(640)
    })

    test('an element teleported out of its container to the body measures nothing', async () => {
      const inside = container(640)

      const result = {}
      const Teleported = defineComponent({
        setup() {
          const el = ref(null)
          result.api = useColumnWidth(el, 'content')

          return () => h(Teleport, { to: 'body' }, [h('div', { ref: el })])
        }
      })
      wrappers.push(mount(Teleported, { attachTo: addHost(inside) }))
      await settleFrames()

      expect(result.api.width.value).toBe(0)
    })
  })

  describe('the shared observer', () => {
    test('consumers of different containers share one ResizeObserver', async () => {
      const a = container(300)
      const b = container(400)

      consume(a)
      consume(b)
      await settleFrames()

      expect(observers.size).toBe(1)
      expect(observe_calls).toEqual([a, b])
    })

    test('consumers of the same container observe it once', async () => {
      const host = container(300)

      const first = consume(host)
      const second = consume(host)
      await settleFrames()

      expect(observe_calls).toEqual([host])
      expect(first.api.width.value).toBe(300)
      expect(second.api.width.value).toBe(300)
    })

    test('the container is released only when its last consumer unmounts', async () => {
      const host = container(300)

      const first = consume(host)
      const second = consume(host)
      await settleFrames()

      first.wrapper.unmount()
      expect(unobserve_calls).toHaveLength(0)

      second.wrapper.unmount()
      expect(unobserve_calls).toEqual([host])
    })

    test('a released container is observed afresh by the next consumer', async () => {
      const host = container(300)

      const first = consume(host)
      await settleFrames()
      first.wrapper.unmount()
      consume(host)
      await settleFrames()

      expect(observe_calls).toEqual([host, host])
      expect(observers.size).toBe(1)
    })

    test('a consumer never claimed anything when its container was missing, so unmount releases nothing', async () => {
      const host = addHost(document.body)
      hosts.push(host)

      const { wrapper } = consume(host)
      await settleFrames()
      wrapper.unmount()

      expect(unobserve_calls).toHaveLength(0)
    })
  })

  describe('atLeast', () => {
    test.each(Object.entries(COLUMN_TOKENS))(
      '%s flips exactly at its pixel width',
      async (token, px) => {
        const host = container(px - 1)

        const { api } = consume(host)
        const at_least = api.atLeast(token)
        await settleFrames()
        expect(at_least.value).toBe(false)

        host.style.width = `${px}px`
        await settleFrames()
        expect(at_least.value).toBe(true)
      }
    )

    test('a container exactly at a token counts as at least it', async () => {
      const host = container(COLUMN_TOKENS['--column-content-md'])

      const { api } = consume(host)
      const at_least = api.atLeast('--column-content-md')
      await settleFrames()

      expect(at_least.value).toBe(true)
    })

    test('is false before any container is resolved', () => {
      const host = addHost(document.body)
      hosts.push(host)

      const { api } = consume(host)

      expect(api.atLeast('--column-content-sm').value).toBe(false)
    })
  })

  describe('resizing', () => {
    test('updates when the container resizes with no window resize', async () => {
      const host = container(300)

      const { api } = consume(host)
      await settleFrames()
      expect(api.width.value).toBe(300)

      host.style.width = '480px'
      await settleFrames()

      expect(api.width.value).toBe(480)
    })

    test('every consumer of a resized container updates together', async () => {
      const host = container(300)

      const first = consume(host)
      const second = consume(host)
      await settleFrames()

      host.style.width = '700px'
      await settleFrames()

      expect(first.api.width.value).toBe(700)
      expect(second.api.width.value).toBe(700)
    })

    test('a resize does not move a sibling container', async () => {
      const a = container(300)
      const b = container(400)

      const first = consume(a)
      const second = consume(b)
      await settleFrames()

      a.style.width = '350px'
      await settleFrames()

      expect(first.api.width.value).toBe(350)
      expect(second.api.width.value).toBe(400)
    })

    test('the width is exposed read-only', async () => {
      const host = container(300)

      const { api } = consume(host)
      await settleFrames()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      api.width.value = 1
      warn.mockRestore()

      expect(api.width.value).toBe(300)
    })
  })
})
