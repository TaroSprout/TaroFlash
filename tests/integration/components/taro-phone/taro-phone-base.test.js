import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import TaroPhoneBase from '@/components/taro-phone/taro-phone-base.vue'
import { slotStub } from '@tests/helpers/slot-stub'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const AppLauncherStub = defineComponent({
  name: 'AppLauncher',
  setup: () => slotStub('app-launcher-stub')
})

function makeWrapper() {
  return mount(TaroPhoneBase, {
    global: { stubs: { AppLauncher: AppLauncherStub } }
  })
}

describe('TaroPhoneBase', () => {
  test('renders the app launcher', () => {
    const wrapper = makeWrapper()
    expect(wrapper.findComponent(AppLauncherStub).exists()).toBe(true)
  })

  test('emits close when the close button is pressed', async () => {
    const wrapper = makeWrapper()
    await wrapper.find('[data-testid="phone"] button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('stamps the constant data-station="window"', () => {
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-testid="phone"]').attributes('data-station')).toBe('window')
  })
})
