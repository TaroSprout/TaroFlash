import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, shallowRef } from 'vue'
import { shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'

const { answer } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef({ layout_mode: 'side-dock' }) }
})

vi.mock('@/layout-context/context', () => ({ useLayoutContext: () => ({ answer }) }))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

import DockChip from '@/components/taro-phone/dock-chip.vue'
import TaroPhoneSm from '@/components/taro-phone/taro-phone-sm.vue'
import { isDockPopoverNamed, useDockPopover } from '@/composables/dock/popovers'
import { useTaroPhoneStore } from '@/stores/taro-phone'

const i18n = createI18n({ locale: 'en-us', legacy: false, messages })

let wrapper
let scope

function mountChip() {
  wrapper = shallowMount(DockChip, { global: { plugins: [i18n] }, attachTo: document.body })

  return wrapper
}

function mountPopover() {
  scope = effectScope()

  return scope.run(() => useDockPopover('taro-phone', shallowRef(null)))
}

const CHIP = '[data-testid="taro-phone-dock-chip"]'
const chip = () => wrapper.get(CHIP)

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  scope?.stop()
  scope = undefined
})

describe('TaroPhoneDockChip', () => {
  test('is a button labelled with the launcher title', () => {
    mountChip()

    expect(chip().element.tagName).toBe('BUTTON')
    expect(chip().attributes('aria-label')).toBe(i18n.global.t('phone.launcher.title'))
  })

  test('wraps the small phone', () => {
    mountChip()

    expect(wrapper.findComponent(TaroPhoneSm).exists()).toBe(true)
  })

  test('names the taro-phone popover while mounted and stops once unmounted', () => {
    expect(isDockPopoverNamed('taro-phone')).toBe(false)

    mountChip()
    expect(isDockPopoverNamed('taro-phone')).toBe(true)

    wrapper.unmount()
    wrapper = undefined
    expect(isDockPopoverNamed('taro-phone')).toBe(false)
  })

  test('a press opens the taro-phone popover and a second press closes it', async () => {
    mountChip()
    const popover = mountPopover()

    await chip().trigger('click')
    expect(popover.is_open.value).toBe(true)

    await chip().trigger('click')
    expect(popover.is_open.value).toBe(false)
  })

  test('hides the small phone while the popover is open and shows it again once closed', async () => {
    mountChip()
    const popover = mountPopover()
    useTaroPhoneStore().bind({ popover, is_desktop: () => false })
    const phone = () => wrapper.findComponent(TaroPhoneSm)

    expect(phone().isVisible()).toBe(true)

    await chip().trigger('click')
    expect(popover.is_open.value).toBe(true)
    expect(phone().isVisible()).toBe(false)
    expect(wrapper.find(CHIP).exists()).toBe(true)

    await chip().trigger('click')
    expect(popover.is_open.value).toBe(false)
    expect(phone().isVisible()).toBe(true)
    expect(wrapper.find(CHIP).exists()).toBe(true)
  })
})
