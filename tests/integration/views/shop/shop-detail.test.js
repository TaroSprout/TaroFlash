import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { testidEl } from '@tests/helpers/testid-el'
import UiIcon from '@/components/ui-kit/icon.vue'
import ShopDetail from '@/views/shop/shop-detail.vue'
import { SHOP_CATALOG } from '@/views/shop/catalog'
import { tiltCard, untiltCard } from '@/utils/animations/card-tilt'

const motion_store = vi.hoisted(() => ({ quiet: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion_store }))
vi.mock('@/utils/animations/card-tilt', () => ({ tiltCard: vi.fn(), untiltCard: vi.fn() }))

const shopStore = vi.hoisted(() => ({
  canAfford: vi.fn(() => true),
  buy: vi.fn(),
  ownedCountOf: vi.fn(() => 0)
}))

vi.mock('@/stores/shop', () => ({ useShopStore: () => shopStore }))

const [REPRIEVE, ASCENDANT] = SHOP_CATALOG

function mountDetail(item = REPRIEVE) {
  return mount(ShopDetail, { props: { item } })
}

beforeEach(() => {
  motion_store.quiet = false
  shopStore.ownedCountOf.mockReset().mockReturnValue(0)
  tiltCard.mockClear()
  untiltCard.mockClear()
})

describe('ShopDetail', () => {
  describe('tilting the card', () => {
    test('the card tilts toward the pointer', async () => {
      const wrapper = mountDetail()

      await testidEl(wrapper, 'shop-detail__frame').trigger('pointermove')

      expect(tiltCard).toHaveBeenCalledExactlyOnceWith(
        testidEl(wrapper, 'shop-detail__tilt').element,
        expect.any(Number),
        expect.any(Number)
      )
    })

    test('the card settles when the pointer leaves', async () => {
      const wrapper = mountDetail()
      const frame = testidEl(wrapper, 'shop-detail__frame')

      await frame.trigger('pointermove')
      await frame.trigger('pointerleave')

      expect(untiltCard).toHaveBeenCalledExactlyOnceWith(
        testidEl(wrapper, 'shop-detail__tilt').element
      )
    })

    test('a quiet motion setting never tilts', async () => {
      motion_store.quiet = true
      const wrapper = mountDetail()

      await testidEl(wrapper, 'shop-detail__frame').trigger('pointermove')

      expect(tiltCard).not.toHaveBeenCalled()
    })
  })

  test.each([
    ['reprieve', REPRIEVE, 'teal'],
    ['ascendant', ASCENDANT, 'pink']
  ])('shows %s on a foil card in its palette', (_, item, palette) => {
    const card = testidEl(mountDetail(item), 'shop-detail__card')

    expect(card.attributes('data-palette')).toBe(palette)
    expect(card.attributes('data-finish')).toBe('foil')
  })

  test('names the card after the item', () => {
    const card = testidEl(mountDetail(), 'shop-detail__card')

    expect(card.attributes('aria-label')).toBe('Reprieve')
  })

  test('renders the item icon as the card medal', () => {
    const medal = testidEl(mountDetail(), 'reward-card__medal')

    expect(medal.findComponent(UiIcon).props('src')).toBe('stopwatch')
  })

  test('leaves the card corners empty', () => {
    const wrapper = mountDetail()

    expect(testidEl(wrapper, 'reward-card__index-top').text()).toBe('')
    expect(testidEl(wrapper, 'reward-card__index-bottom').text()).toBe('')
  })

  test('shows the item name and description', () => {
    const wrapper = mountDetail()

    expect(testidEl(wrapper, 'shop-detail__name').text()).toBe('Reprieve')
    expect(testidEl(wrapper, 'shop-detail__description').text()).toBe(
      'Earn a clip for every card you barely remember. Up to 2.'
    )
  })

  test('shows how many of the item the member owns beside its name', () => {
    shopStore.ownedCountOf.mockReturnValue(4)

    const title = testidEl(mountDetail(), 'shop-detail__title')

    expect(shopStore.ownedCountOf).toHaveBeenCalledWith(REPRIEVE.key)
    expect(testidEl(title, 'shop-detail__name').text()).toBe('Reprieve')
    expect(testidEl(title, 'shop-detail__owned-count').text()).toBe('×4')
    expect(testidEl(title, 'shop-detail__owned').findComponent(UiIcon).props('src')).toBe('pouch')
  })

  test('keeps the owned count off the tilting card', () => {
    const tilt = testidEl(mountDetail(), 'shop-detail__tilt')

    expect(testidEl(tilt, 'shop-detail__owned').exists()).toBe(false)
  })

  test('the buy button carries the price', () => {
    const button = testidEl(mountDetail(ASCENDANT), 'shop-buy-button')

    expect(button.attributes('data-palette')).toBe('yellow')
    expect(testidEl(button, 'ui-kit-button__badge').exists()).toBe(true)
    expect(testidEl(button, 'ui-kit-paperclips__amount').text()).toBe(String(ASCENDANT.cost))
  })
})
