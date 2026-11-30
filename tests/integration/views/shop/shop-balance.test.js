import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { testidEl } from '@tests/helpers/testid-el'
import ShopBalance from '@/views/shop/shop-balance.vue'

const { paperclipStore } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return { paperclipStore: reactive({ balance: undefined }) }
})

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

beforeEach(() => {
  paperclipStore.balance = undefined
})

describe('ShopBalance', () => {
  test('shows the loaded balance on a pill', () => {
    paperclipStore.balance = 50

    const wrapper = mount(ShopBalance)

    expect(wrapper.attributes('data-pill')).toBe('true')
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe('50')
  })

  test('shows a skeleton until the balance loads', () => {
    const wrapper = mount(ShopBalance)

    expect(testidEl(wrapper, 'ui-kit-paperclips__skeleton').exists()).toBe(true)
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').exists()).toBe(false)
  })

  test('swaps the skeleton for the amount once the balance arrives', async () => {
    const wrapper = mount(ShopBalance)

    paperclipStore.balance = 12
    await nextTick()

    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe('12')
  })
})
