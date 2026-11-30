import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { testidAll, testidEl } from '@tests/helpers/testid-el'
import RewardCard from '@/components/rewards/reward-card/index.vue'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'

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

function face(wrapper) {
  return testidEl(wrapper, 'reward-card__face')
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

  test('takes its css sheen duration from the finish surface', () => {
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

  test.each(['plain', 'foil', 'holo'])('the %s finish masks the aztec pattern', (finish) => {
    const el = testidEl(mountCard({ finish }), 'reward-card__pattern').element

    expect(el.classList.contains('pattern-mask')).toBe(true)
    expect(el.style.getPropertyValue('--bgx-image')).toBe('var(--bgx-aztec)')
    expect(el.style.getPropertyValue('--bgx-fill')).toBe('var(--card-pattern-fill)')
  })

  describe('finish surface', () => {
    test.each(['plain', 'foil', 'holo'])(
      'the %s face is a finish layer of that finish',
      (finish) => {
        const layer = face(mountCard({ finish }))

        expect(layer.attributes('data-finish')).toBe(finish)
        expect(layer.attributes('data-render')).toBe('css')
      }
    )

    test('the face sweeps only on the front card', () => {
      expect(mountCard({ front: true }).findComponent(UiFinishLayer).props('sweep')).toBe(true)
      expect(mountCard({ front: false }).findComponent(UiFinishLayer).props('sweep')).toBe(false)
    })

    test('the medal, index and pattern live inside the face in either mode', () => {
      const content = testidEl(mountCard(), 'ui-finish-layer__content')

      expect(testidEl(content, 'reward-card__pattern').exists()).toBe(true)
      expect(testidEl(content, 'test-medal').exists()).toBe(true)
      expect(testidAll(content, 'test-index')).toHaveLength(2)
    })

    test('in css mode the base and the sheen sweep are drawn', () => {
      const wrapper = mountCard({ finish: 'foil' })
      const clip = testidEl(wrapper, 'ui-finish-layer__clip')

      expect(testidEl(wrapper, 'reward-card__base').exists()).toBe(true)
      expect(testidEl(clip, 'reward-card__sheen').exists()).toBe(true)
    })

    test('the sparks sit outside the face so they can overhang it', () => {
      const wrapper = mountCard({ finish: 'foil' })

      expect(testidEl(face(wrapper), 'reward-card__sparks').exists()).toBe(false)
      expect(testidEl(wrapper, 'reward-card__sparks').exists()).toBe(true)
    })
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
    test('foil renders three white sparks', () => {
      const sparks = testidAll(mountCard({ finish: 'foil' }), 'reward-card__spark')

      expect(sparks).toHaveLength(3)
      expect(sparks[0].classes()).not.toContain('reward-card-sparks__spark--rainbow')
    })

    test('holo renders four rainbow sparks', () => {
      const sparks = testidAll(mountCard({ finish: 'holo' }), 'reward-card__spark')

      expect(sparks).toHaveLength(4)
      sparks.forEach((spark) => {
        expect(spark.classes()).toContain('reward-card-sparks__spark--rainbow')
      })
    })

    test.each(['foil', 'holo'])('%s sparks are active only on the front card', (finish) => {
      const front = mountCard({ finish, front: true })
      const behind = mountCard({ finish, front: false })

      expect(testidEl(front, 'reward-card__sparks').attributes('data-active')).toBe('true')
      expect(testidEl(behind, 'reward-card__sparks').attributes('data-active')).toBe('false')
    })
  })
})
