import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent } from 'vue'
import { TaroPhoneBase } from '@tests/support/components/taro-phone/taro-phone-base/taro-phone-base.js'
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
  return TaroPhoneBase.mount({ stubs: { AppLauncher: AppLauncherStub } })
}

describe('TaroPhoneBase', () => {
  test('renders the app launcher', () => {
    const phone = makeWrapper()
    expect(phone.launcher.exists()).toBe(true)
  })

  test('emits close when the close button is pressed', async () => {
    const phone = makeWrapper()
    await phone.close.trigger('click')
    expect(phone.emitted('close')).toHaveLength(1)
  })

  test('stamps the constant data-station="window"', () => {
    const phone = makeWrapper()
    expect(phone.attr('data-station')).toBe('window')
  })
})
