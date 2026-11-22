import { describe, test, expect, afterEach } from 'vite-plus/test'
import { defineComponent, h, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { settleFrames } from '@tests/helpers/settle'
import { COLUMN_TOKENS } from '@/utils/width-lines'
import { provideColumn, useColumnWidth } from '@/layout-context'

let wrapper
let hosts = []

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  hosts.forEach((host) => host.remove())
  hosts = []
})

function mountColumn({ name = 'content', width = 300, consumers = ['content'] } = {}) {
  const result = { consumers: [], handle: null }

  const Consumer = defineComponent({
    props: { column: { type: String, required: true } },
    setup(props) {
      result.consumers.push(useColumnWidth(props.column))
      return () => h('div')
    }
  })

  const Host = defineComponent({
    setup() {
      const el = useTemplateRef('column-el')
      result.handle = provideColumn(el, name)

      return () =>
        h('div', { ref: 'column-el', style: { width: `${width}px` } }, [
          ...consumers.map((column) => h(Consumer, { column }))
        ])
    }
  })

  const target = document.createElement('div')
  document.body.appendChild(target)
  hosts.push(target)
  wrapper = mount(Host, { attachTo: target })
  result.host = wrapper.element

  return result
}

describe('provideColumn / useColumnWidth', () => {
  test('a descendant reads the width the host column provided', async () => {
    const { consumers } = mountColumn({ width: 520 })
    await settleFrames()

    expect(consumers[0].width.value).toBe(520)
  })

  test('the provider gets the same handle back', async () => {
    const { consumers, handle } = mountColumn({ width: 520 })
    await settleFrames()

    expect(handle.width.value).toBe(520)
    expect(consumers[0].width).toBe(handle.width)
  })

  test('a consumer of another column name does not see it', async () => {
    const { consumers } = mountColumn({ name: 'dialog', width: 520, consumers: ['content'] })
    await settleFrames()

    expect(consumers[0].width.value).toBe(0)
  })

  test('each column name is keyed separately', async () => {
    const { consumers } = mountColumn({
      name: 'window',
      width: 640,
      consumers: ['window', 'reader']
    })
    await settleFrames()

    expect(consumers[0].width.value).toBe(640)
    expect(consumers[1].width.value).toBe(0)
  })

  test('without a provider the width is 0 and nothing throws', () => {
    let handle
    const Orphan = defineComponent({
      setup() {
        handle = useColumnWidth('content')
        return () => h('div')
      }
    })
    wrapper = mount(Orphan)

    expect(handle.width.value).toBe(0)
    expect(handle.atLeast('--column-content-sm').value).toBe(false)
  })

  test('the host width follows a resize', async () => {
    const { consumers, host } = mountColumn({ width: 300 })
    await settleFrames()

    host.style.width = '480px'
    await settleFrames()

    expect(consumers[0].width.value).toBe(480)
  })

  test('every consumer under one host shares the same measurement', async () => {
    const { consumers } = mountColumn({ width: 410, consumers: ['content', 'content'] })
    await settleFrames()

    expect(consumers[0].width).toBe(consumers[1].width)
    expect(consumers[1].width.value).toBe(410)
  })

  describe('atLeast', () => {
    test.each(Object.entries(COLUMN_TOKENS))(
      '%s flips exactly at its pixel width',
      async (token, px) => {
        const { consumers, host } = mountColumn({ width: px - 1 })
        const at_least = consumers[0].atLeast(token)
        await settleFrames()
        expect(at_least.value).toBe(false)

        host.style.width = `${px}px`
        await settleFrames()
        expect(at_least.value).toBe(true)
      }
    )
  })
})
