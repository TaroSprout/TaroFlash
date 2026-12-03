import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ImageLayoutPicker } from '@tests/support/views/deck-settings/sections/tab-design/card-designer/image-layout-picker/image-layout-picker'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

function makePicker(props = {}) {
  let layout = props.layout
  const wrapper = ImageLayoutPicker.mount({
    props: {
      ...props,
      'onUpdate:layout': (v) => {
        layout = v
        wrapper.setProps({ layout: v })
      }
    }
  })
  return { wrapper, getLayout: () => layout }
}

describe('ImageLayoutPicker', () => {
  beforeEach(() => mockEmitSfx.mockClear())

  test('renders one option per layout', () => {
    const { wrapper } = makePicker()
    expect(wrapper.options).toHaveLength(3)
  })

  test('renders a skeleton preview for each layout', () => {
    const { wrapper } = makePicker()
    const layouts = wrapper.skeletons.map((el) => el.attributes('data-layout'))
    expect(layouts).toEqual(['above', 'below', 'behind'])
  })

  test('defaults the active option to "above" when layout is unset', () => {
    const { wrapper } = makePicker()
    expect(wrapper.option('above').attributes('data-active')).toBe('true')
    expect(wrapper.option('below').attributes('data-active')).toBe('false')
  })

  test('marks the active option from the layout model', () => {
    const { wrapper } = makePicker({ layout: 'behind' })
    expect(wrapper.option('behind').attributes('data-active')).toBe('true')
    expect(wrapper.option('above').attributes('data-active')).toBe('false')
  })

  test('clicking an option updates the layout model', async () => {
    const { wrapper, getLayout } = makePicker()
    await wrapper.option('behind').trigger('click')
    expect(getLayout()).toBe('behind')
  })

  test('clicking the active option does not change the model', async () => {
    const { wrapper, getLayout } = makePicker({ layout: 'below' })
    await wrapper.option('below').trigger('click')
    expect(getLayout()).toBe('below')
  })

  test('plays select sfx when changing to a new option', async () => {
    const { wrapper } = makePicker({ layout: 'above' })
    await wrapper.option('below').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
  })

  test('plays reselect sfx when clicking the active option', async () => {
    const { wrapper } = makePicker({ layout: 'above' })
    await wrapper.option('above').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.deselect')
  })
})
