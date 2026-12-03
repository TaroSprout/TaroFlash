import { describe, test, expect } from 'vite-plus/test'
import { reactive, defineComponent, h, nextTick } from 'vue'
import { CoverDesigner } from '@tests/support/views/deck-settings/sections/cover-designer/cover-designer'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { SUPPORTED_ICONS } from '@/utils/cover'

function slotlessStub(name) {
  return defineComponent({
    name,
    inheritAttrs: true,
    props: {
      supported_palettes: { type: Array, default: () => [] },
      supported_icons: { type: Array, default: () => [] },
      supported_patterns: { type: Array, default: () => [] },
      palette: { default: undefined },
      icon: { default: undefined },
      selected_pattern: { default: undefined }
    },
    setup(props) {
      return () => h('div', { 'data-testid': `${name}-stub`, 'data-props': JSON.stringify(props) })
    }
  })
}

const UiThemePickerStub = slotlessStub('UiThemePicker')
const IconPickerStub = slotlessStub('IconPicker')
const UiPatternPickerStub = slotlessStub('UiPatternPicker')

const SectionListStub = defineComponent({
  name: 'SectionList',
  setup(_p, { slots }) {
    return () => h('div', { 'data-testid': 'section-list-stub' }, slots.default?.())
  }
})

function makeDesigner(initial = {}) {
  const config = reactive(initial)
  const wrapper = CoverDesigner.mount({
    shallow: true,
    props: { config },
    global: {
      stubs: {
        UiThemePicker: UiThemePickerStub,
        IconPicker: IconPickerStub,
        UiPatternPicker: UiPatternPickerStub,
        SectionList: SectionListStub
      }
    }
  })
  return { wrapper, config }
}

describe('CoverDesigner toolbar', () => {
  test('renders all three pickers', () => {
    const { wrapper } = makeDesigner()
    expect(wrapper.root.exists()).toBe(true)
    expect(SlotProbe.in(wrapper, 'UiThemePicker-stub').root.exists()).toBe(true)
    expect(SlotProbe.in(wrapper, 'IconPicker-stub').root.exists()).toBe(true)
    expect(SlotProbe.in(wrapper, 'UiPatternPicker-stub').root.exists()).toBe(true)
  })

  test('forwards config fields to the appropriate picker', () => {
    const { wrapper } = makeDesigner({
      palette: 'pink',
      icon: SUPPORTED_ICONS[0],
      pattern: 'wave'
    })

    const bg = wrapper.theme_picker.props()
    expect(bg.palette).toBe('pink')
    expect(bg.supported_palettes).toEqual(expect.arrayContaining(['blue', 'green', 'purple']))

    const iconProps = wrapper.icon_picker.props()
    expect(iconProps.icon).toBe(SUPPORTED_ICONS[0])
    expect(iconProps.palette).toBe('pink')
    expect(iconProps.supported_icons).toEqual(
      expect.arrayContaining([SUPPORTED_ICONS[0], SUPPORTED_ICONS[1]])
    )

    const patternProps = wrapper.pattern_picker.props()
    expect(patternProps.selected_pattern).toBe('wave')
    expect(patternProps.supported_patterns).toEqual(expect.arrayContaining(['wave', 'aztec']))
  })

  test('update:palette from UiThemePicker mutates config.palette', async () => {
    const { wrapper, config } = makeDesigner({ palette: 'blue' })
    wrapper.theme_picker.vm.$emit('update:palette', 'red')
    await nextTick()
    expect(config.palette).toBe('red')
  })

  test('update:icon from IconPicker mutates config.icon', async () => {
    const { wrapper, config } = makeDesigner()
    wrapper.icon_picker.vm.$emit('update:icon', 'store')
    await nextTick()
    expect(config.icon).toBe('store')
  })

  test('update:pattern from UiPatternPicker mutates config.pattern', async () => {
    const { wrapper, config } = makeDesigner({ pattern: 'wave' })
    wrapper.pattern_picker.vm.$emit('update:pattern', 'aztec')
    await nextTick()
    expect(config.pattern).toBe('aztec')
  })
})
