import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { effectScope, shallowRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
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

import { DockChip } from '@tests/support/components/taro-phone/dock-chip/dock-chip.js'
import { isDockPopoverNamed, useDockPopover } from '@/composables/dock/popovers'
import { useTaroPhoneStore } from '@/stores/taro-phone'

const i18n = createI18n({ locale: 'en-us', legacy: false, messages })

let chip
let scope

function mountChip() {
  const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  chip = DockChip.mount({
    shallow: true,
    global: { plugins: [i18n, pinia] },
    attachTo: document.body
  })

  return chip
}

function mountPopover() {
  scope = effectScope()

  return scope.run(() => useDockPopover('taro-phone', shallowRef(null)))
}

afterEach(() => {
  chip?.unmount()
  chip = undefined
  scope?.stop()
  scope = undefined
})

describe('TaroPhoneDockChip', () => {
  test('is a button labelled with the launcher title', () => {
    mountChip()

    expect(chip.attr('aria-label')).toBe(i18n.global.t('phone.launcher.title'))
  })

  test('wraps the small phone', () => {
    mountChip()

    expect(chip.phone.exists()).toBe(true)
  })

  test('names the taro-phone popover while mounted and stops once unmounted', () => {
    expect(isDockPopoverNamed('taro-phone')).toBe(false)

    mountChip()
    expect(isDockPopoverNamed('taro-phone')).toBe(true)

    chip.unmount()
    chip = undefined
    expect(isDockPopoverNamed('taro-phone')).toBe(false)
  })

  test('a press opens the taro-phone popover and a second press closes it', async () => {
    mountChip()
    const popover = mountPopover()

    await chip.trigger('click')
    expect(popover.is_open.value).toBe(true)

    await chip.trigger('click')
    expect(popover.is_open.value).toBe(false)
  })

  test('hides the small phone while the popover is open and shows it again once closed', async () => {
    mountChip()
    const popover = mountPopover()
    useTaroPhoneStore().bind({ popover })
    const phone = () => chip.phone

    expect(phone().isVisible()).toBe(true)

    await chip.trigger('click')
    expect(popover.is_open.value).toBe(true)
    expect(phone().isVisible()).toBe(false)
    expect(chip.exists).toBe(true)

    await chip.trigger('click')
    expect(popover.is_open.value).toBe(false)
    expect(phone().isVisible()).toBe(true)
    expect(chip.exists).toBe(true)
  })
})
