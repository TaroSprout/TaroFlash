import { describe, test, expect, vi } from 'vite-plus/test'
import { config, mount } from '@vue/test-utils'
import { testidAll, testidEl } from '@tests/helpers/testid-el'
import Shop from '@/views/shop/index.vue'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

vi.mock('@/composables/ui/theme-status-bar-text', () => ({ useThemeStatusBarText: vi.fn() }))

const { paperclipStore } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return { paperclipStore: reactive({ balance: 50 }) }
})

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

const shopStore = vi.hoisted(() => ({
  canAfford: vi.fn(() => true),
  canBuy: vi.fn(() => true),
  buy: vi.fn()
}))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => ({ ownedCountOf: () => 0 }) }))

vi.mock('@/stores/shop', () => ({
  useShopStore: () => shopStore,
  shopEvents: { purchased: { on: () => () => {} } }
}))

const { columnState } = vi.hoisted(() => ({ columnState: { atLeast: null, is_two_column: null } }))

vi.mock('@/layout-context/column-width', async (importOriginal) => {
  const original = await importOriginal()
  const { ref } = await import('vue')
  columnState.is_two_column = ref(true)
  columnState.atLeast = vi.fn(() => columnState.is_two_column)

  return { ...original, useColumnWidth: () => ({ atLeast: columnState.atLeast }) }
})

function mountShop({ two_column = true } = {}) {
  columnState.is_two_column.value = two_column

  return mount(Shop)
}

function translate(key) {
  const [i18n] = config.global.plugins

  return i18n.global.t(key)
}

function rows(wrapper) {
  return testidAll(wrapper, 'shop-item-row')
}

describe('Shop', () => {
  test('renders on the green palette with the shop title and balance', () => {
    const wrapper = mountShop()

    expect(wrapper.attributes('data-palette')).toBe('green')
    expect(testidEl(wrapper, 'dialog-card-header__title').text()).toBe('Shop')
    const balance = testidEl(testidEl(wrapper, 'dialog-card-header__end'), 'shop-balance')

    expect(testidEl(balance, 'ui-kit-paperclips__amount').text()).toBe('50')
  })

  test('lists one row per catalog item', () => {
    expect(rows(mountShop())).toHaveLength(2)
  })

  test('closes the list with seven locked rows hidden from assistive tech', () => {
    const locked_item = testidEl(mountShop(), 'shop-item-list__locked')

    expect(locked_item.attributes('aria-hidden')).toBe('true')
    expect(testidAll(locked_item, 'shop-locked-rows__row')).toHaveLength(7)
  })

  test('selects the first item by default', () => {
    const wrapper = mountShop()

    expect(rows(wrapper).map((row) => row.attributes('data-active'))).toEqual(['true', 'false'])
    expect(testidEl(wrapper, 'shop-detail__name').text()).toBe('Reprieve')
  })

  test('selecting a row moves the selection and updates the detail pane', async () => {
    const wrapper = mountShop()

    await rows(wrapper)[1].trigger('click')

    expect(rows(wrapper).map((row) => row.attributes('data-active'))).toEqual(['false', 'true'])
    expect(testidEl(wrapper, 'shop-detail__name').text()).toBe('Ascendant')
    expect(testidEl(wrapper, 'shop-detail__card').attributes('data-palette')).toBe('pink')
  })

  test('reads the dialog column against the dialog md token', () => {
    mountShop()

    expect(columnState.atLeast).toHaveBeenCalledWith('--column-dialog-md')
  })

  test('in a narrow dialog column, drops the detail pane and expands the selected row inline', async () => {
    const wrapper = mountShop({ two_column: false })

    expect(testidEl(wrapper, 'shop-detail').exists()).toBe(false)
    expect(rows(wrapper).map((row) => row.attributes('data-expanded'))).toEqual(['true', undefined])
    expect(testidAll(wrapper, 'shop-inline-detail')).toHaveLength(1)

    await rows(wrapper)[1].trigger('click')

    expect(rows(wrapper).map((row) => row.attributes('data-expanded'))).toEqual([undefined, 'true'])
    expect(testidEl(wrapper, 'shop-inline-detail__description').text()).toBe(
      translate('shop.item.ascendant.description')
    )
  })
})
