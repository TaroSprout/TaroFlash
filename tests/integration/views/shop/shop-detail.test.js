import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { testidEl } from '@tests/helpers/testid-el'
import UiIcon from '@/components/ui-kit/icon.vue'
import ShopDetail from '@/views/shop/shop-detail.vue'
import { SHOP_ITEMS } from '@/views/shop/catalog'

const [REPRIEVE, ASCENDANT] = SHOP_ITEMS

function mountDetail(item = REPRIEVE) {
  return mount(ShopDetail, { props: { item } })
}

describe('ShopDetail', () => {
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

  test('the buy button is disabled and carries the price', () => {
    const button = testidEl(mountDetail(ASCENDANT), 'shop-buy-button')

    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('data-palette')).toBe('yellow')
    expect(testidEl(button, 'ui-kit-button__badge').exists()).toBe(true)
    expect(testidEl(button, 'ui-kit-paperclips__amount').text()).toBe('15')
  })
})
