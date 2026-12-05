import { describe, test, expect, vi } from 'vite-plus/test'
import { config } from '@vue/test-utils'
import { SHOP_LISTINGS } from '@shared/shop'
import { ShopView } from '@tests/support/views/shop/shop-view'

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

  return ShopView.mount()
}

function translate(key) {
  const [i18n] = config.global.plugins

  return i18n.global.t(key)
}

describe('Shop', () => {
  test('renders on the green palette with the shop title and balance', () => {
    const shop = mountShop()

    expect(shop.root.attributes('data-palette')).toBe('green')
    expect(shop.header.title.text()).toBe('Shop')
    expect(shop.balance.pill.amount.text()).toBe('50')
  })

  test('lists one row per catalog item', () => {
    expect(mountShop().rows).toHaveLength(SHOP_LISTINGS.length)
  })

  test('closes the list with three locked rows hidden from assistive tech', () => {
    const list = mountShop().item_list

    expect(list.locked.attributes('aria-hidden')).toBe('true')
    expect(list.locked_rows.rows).toHaveLength(3)
  })

  test('selects the first item by default', () => {
    const shop = mountShop()

    expect(shop.rows.map((row) => row.attr('data-active'))).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false'
    ])
    expect(shop.detail.name.text()).toBe('Redemption')
  })

  test('selecting a row moves the selection and updates the detail pane', async () => {
    const shop = mountShop()

    await shop.rows[1].trigger('click')

    expect(shop.rows.map((row) => row.attr('data-active'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false'
    ])
    expect(shop.detail.name.text()).toBe('Hot Hand')
    expect(shop.detail.powerup_card.face.attributes('data-ink')).toBe('pink')
  })

  test('reads the dialog column against the dialog md token', () => {
    mountShop()

    expect(columnState.atLeast).toHaveBeenCalledWith('--column-dialog-md')
  })

  test('in a narrow dialog column, drops the detail pane and expands the selected row inline', async () => {
    const shop = mountShop({ two_column: false })

    expect(shop.detail.exists).toBe(false)
    expect(shop.rows.map((row) => row.attr('data-expanded'))).toEqual([
      'true',
      undefined,
      undefined,
      undefined,
      undefined
    ])
    expect(shop.item_list.inline_details).toHaveLength(1)

    await shop.rows[1].trigger('click')

    expect(shop.rows.map((row) => row.attr('data-expanded'))).toEqual([
      undefined,
      'true',
      undefined,
      undefined,
      undefined
    ])
    expect(shop.item_list.inline_detail.description.text()).toBe(
      translate('shop.item.ascendant.description')
    )
  })
})
