import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { RewardCard } from '@tests/support/components/rewards/reward-card/reward-card.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'

function mountCard({ palette = 'teal', ...props } = {}, slots = {}) {
  return RewardCard.mount({
    props: { finish: 'plain', label: 'Card label', front: false, ...props },
    attrs: { 'data-palette': palette },
    slots: {
      medal: () => h('span', { 'data-testid': 'test-medal' }),
      index: () => h('span', { 'data-testid': 'test-index' }),
      ...slots
    }
  })
}

describe('RewardCard', () => {
  test('is an image named by its label', () => {
    const card = mountCard({ label: 'Paperclips Earned: 4' })

    expect(card.attr('role')).toBe('img')
    expect(card.attr('aria-label')).toBe('Paperclips Earned: 4')
  })

  test('opts its root into the palette and names its finish', () => {
    const card = mountCard({ palette: 'orange', finish: 'foil' })

    expect(card.attr('data-palette')).toBe('orange')
    expect(card.attr('data-finish')).toBe('foil')
  })

  test('reports whether it is the front card', () => {
    expect(mountCard({ front: true }).attr('data-front')).toBe('true')
    expect(mountCard({ front: false }).attr('data-front')).toBe('false')
  })

  test('renders the medal once inside the panel and the index in both corners', () => {
    const card = mountCard()

    expect(SlotProbe.in(card.panel, 'test-medal').exists).toBe(true)
    expect(SlotProbe.every(card, { block: 'test-medal' })).toHaveLength(1)
    expect(SlotProbe.in(card.index_top, 'test-index').exists).toBe(true)
    expect(SlotProbe.in(card.index_bottom, 'test-index').exists).toBe(true)
  })

  test('leaves its tilt and reveal delay to the host', () => {
    const card = mountCard()

    expect(card.root.element.style.getPropertyValue('--card-tilt')).toBe('')
    expect(card.root.element.style.getPropertyValue('--card-reveal-delay')).toBe('')
  })

  test.each(['plain', 'foil', 'holo'])('the %s finish masks the aztec pattern', (finish) => {
    const el = mountCard({ finish }).pattern.element

    expect(el.classList.contains('pattern-mask')).toBe(true)
    expect(el.style.getPropertyValue('--bgx-image')).toBe('var(--bgx-aztec)')
    expect(el.style.getPropertyValue('--bgx-fill')).toBe('var(--card-pattern-fill)')
  })

  describe('finish surface', () => {
    test.each(['plain', 'foil', 'holo'])(
      'the %s face is a finish layer of that finish',
      (finish) => {
        const layer = mountCard({ finish }).face

        expect(layer.attributes('data-finish')).toBe(finish)
        expect(layer.attributes('data-render')).toBe('css')
      }
    )

    test('the face sweeps only on the front card', () => {
      expect(mountCard({ front: true }).finish_layer.props('sweep')).toBe(true)
      expect(mountCard({ front: false }).finish_layer.props('sweep')).toBe(false)
    })

    test('the pattern prints on the face ground under the medal and index', () => {
      const card = mountCard()
      const content = card.finish.content

      expect(card.ground_pattern.exists()).toBe(true)
      expect(SlotProbe.in(content, 'test-medal').exists).toBe(true)
      expect(SlotProbe.every(content, { block: 'test-index' })).toHaveLength(2)
    })

    test('the sparks sit outside the face so they can overhang it', () => {
      const card = mountCard({ finish: 'foil' })

      expect(card.face_sparks.exists()).toBe(false)
      expect(card.sparks.exists()).toBe(true)
    })
  })

  test('holo renders with any palette', () => {
    const card = mountCard({ finish: 'holo', palette: 'green' })

    expect(card.attr('data-palette')).toBe('green')
    expect(card.face.attributes('data-finish')).toBe('holo')
  })

  describe('sparks', () => {
    test('plain renders no sparks', () => {
      expect(mountCard({ finish: 'plain' }).sparks.exists()).toBe(false)
    })

    test('foil renders three white sparks', () => {
      const sparks = mountCard({ finish: 'foil' }).spark_list

      expect(sparks).toHaveLength(3)
      expect(sparks[0].classes()).not.toContain('reward-card-sparks__spark--rainbow')
    })

    test('holo renders four rainbow sparks', () => {
      const sparks = mountCard({ finish: 'holo' }).spark_list

      expect(sparks).toHaveLength(4)
      sparks.forEach((spark) => {
        expect(spark.classes()).toContain('reward-card-sparks__spark--rainbow')
      })
    })

    test.each(['foil', 'holo'])('%s sparks are active only on the front card', (finish) => {
      const front = mountCard({ finish, front: true })
      const behind = mountCard({ finish, front: false })

      expect(front.sparks.attributes('data-active')).toBe('true')
      expect(behind.sparks.attributes('data-active')).toBe('false')
    })
  })
})
