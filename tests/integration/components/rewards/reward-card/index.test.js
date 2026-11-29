import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { testidAll, testidEl } from '@tests/helpers/testid-el'
import RewardCard from '@/components/rewards/reward-card/index.vue'

function mountCard({ palette = 'teal', ...props } = {}, slots = {}) {
  return mount(RewardCard, {
    props: { finish: 'plain', label: 'Card label', front: false, ...props },
    attrs: { 'data-palette': palette },
    slots: {
      medal: () => h('span', { 'data-testid': 'test-medal' }),
      index: () => h('span', { 'data-testid': 'test-index' }),
      ...slots
    }
  })
}

const EFFECTS = [
  'reward-card__overlay',
  'reward-card__glide',
  'reward-card__sparks',
  'reward-card__hue-shift'
]

function effectsShown(wrapper) {
  return EFFECTS.filter((id) => testidEl(wrapper, id).exists())
}

describe('RewardCard', () => {
  test('is an image named by its label', () => {
    const wrapper = mountCard({ label: 'Paperclips Earned: 4' })

    expect(wrapper.attributes('role')).toBe('img')
    expect(wrapper.attributes('aria-label')).toBe('Paperclips Earned: 4')
  })

  test('opts its root into the palette and names its finish', () => {
    const wrapper = mountCard({ palette: 'orange', finish: 'foil' })

    expect(wrapper.attributes('data-palette')).toBe('orange')
    expect(wrapper.attributes('data-finish')).toBe('foil')
  })

  test('reports whether it is the front card', () => {
    expect(mountCard({ front: true }).attributes('data-front')).toBe('true')
    expect(mountCard({ front: false }).attributes('data-front')).toBe('false')
  })

  test('renders the medal once inside the panel and the index in both corners', () => {
    const wrapper = mountCard()

    expect(testidEl(testidEl(wrapper, 'reward-card__panel'), 'test-medal').exists()).toBe(true)
    expect(testidAll(wrapper, 'test-medal')).toHaveLength(1)
    expect(testidEl(testidEl(wrapper, 'reward-card__index-top'), 'test-index').exists()).toBe(true)
    expect(testidEl(testidEl(wrapper, 'reward-card__index-bottom'), 'test-index').exists()).toBe(
      true
    )
  })

  test('takes its sheen duration from the finish', () => {
    expect(
      mountCard({ finish: 'plain' }).element.style.getPropertyValue('--card-sheen-duration')
    ).toBe('1.1s')
    expect(
      mountCard({ finish: 'foil' }).element.style.getPropertyValue('--card-sheen-duration')
    ).toBe('1.6s')
  })

  test('leaves its tilt and reveal delay to the host', () => {
    const wrapper = mountCard()

    expect(wrapper.element.style.getPropertyValue('--card-tilt')).toBe('')
    expect(wrapper.element.style.getPropertyValue('--card-reveal-delay')).toBe('')
  })

  test.each([
    ['plain', 'aztec'],
    ['foil', 'bank-note'],
    ['holo', 'endless-clouds']
  ])('the %s finish masks the %s pattern through style vars', (finish, pattern) => {
    const el = testidEl(mountCard({ finish }), 'reward-card__pattern').element

    expect(el.classList.contains('pattern-mask')).toBe(true)
    expect(el.style.getPropertyValue('--bgx-image')).toBe(`var(--bgx-${pattern})`)
    expect(el.style.getPropertyValue('--bgx-fill')).toBe('var(--card-pattern-fill)')
  })

  describe('finish effects', () => {
    test('plain shows none of the effects', () => {
      expect(effectsShown(mountCard({ finish: 'plain' }))).toEqual([])
    })

    test('foil shows the overlay, glide and sparks', () => {
      expect(effectsShown(mountCard({ finish: 'foil' }))).toEqual([
        'reward-card__overlay',
        'reward-card__glide',
        'reward-card__sparks'
      ])
    })

    test('holo shows every foil effect plus the hue shift', () => {
      expect(effectsShown(mountCard({ finish: 'holo' }))).toEqual(EFFECTS)
    })

    test('holo renders with any palette', () => {
      const wrapper = mountCard({ finish: 'holo', palette: 'green' })

      expect(wrapper.attributes('data-palette')).toBe('green')
      expect(testidEl(wrapper, 'reward-card__hue-shift').exists()).toBe(true)
    })
  })

  describe('sparks', () => {
    test('renders three sparks', () => {
      expect(testidAll(mountCard({ finish: 'foil' }), 'reward-card__spark')).toHaveLength(3)
    })

    test('are active only on the front card', () => {
      const front = mountCard({ finish: 'foil', front: true })
      const behind = mountCard({ finish: 'foil', front: false })

      expect(testidEl(front, 'reward-card__sparks').attributes('data-active')).toBe('true')
      expect(testidEl(behind, 'reward-card__sparks').attributes('data-active')).toBe('false')
    })
  })
})
