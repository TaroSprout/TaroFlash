import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import { spyAnimation } from '@tests/helpers/motion-animation'
import { emitSfx } from '@/sfx/bus'
import {
  fillScore,
  measureScore,
  morphScore,
  placeHero,
  placeScore,
  popCount,
  releaseScore,
  restScore,
  scoreCrossings
} from '@/utils/animations/payout-score'
import PayoutScore from '@/components/rewards/session-payout/payout-score.vue'

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

vi.mock('@/utils/animations/payout-score', async (importOriginal) => ({
  ...(await importOriginal()),
  fillScore: vi.fn(),
  measureScore: vi.fn(),
  morphScore: vi.fn(),
  placeHero: vi.fn(),
  placeScore: vi.fn(),
  popCount: vi.fn(),
  releaseScore: vi.fn(),
  restScore: vi.fn()
}))

const POSE = { y: 270, x: -14, scale_x: 1.2 }

const SEGMENTS = [
  { key: 'again', rating: 1, count: 2, passed: false },
  { key: 'hard', rating: 2, count: 1, passed: true },
  { key: 'good', rating: 3, count: 4, passed: true },
  { key: 'easy', rating: 4, count: 0, passed: true }
]

let exposed

const Host = defineComponent({
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () =>
      h(PayoutScore, {
        ...attrs,
        ref: (instance) => {
          exposed = instance
        }
      })
  }
})

function score() {
  return exposed
}

const mountScore = mountFactory(Host, {
  segments: SEGMENTS,
  correct: 5,
  total: 7,
  new_count: 3,
  stage: 'score',
  has_awards: true
})

let fill_handle
let fill_run
let pop_handles

function heading(wrapper) {
  return testidEl(wrapper, 'session-payout__passed').text()
}

function legendCount(wrapper, key) {
  return testidEl(wrapper, `session-payout__legend-${key}-count`).text()
}

function crossOf() {
  score().fill()

  return vi.mocked(fillScore).mock.calls[0][1]
}

enableAutoUnmount(afterEach)

describe('payout-score', () => {
  beforeEach(() => {
    vi.mocked(emitSfx).mockClear()
    fill_handle = spyAnimation()
    fill_run = vi.fn(() => fill_handle)
    pop_handles = []
    vi.mocked(fillScore)
      .mockReset()
      .mockImplementation(() => fill_run)
    vi.mocked(morphScore)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(popCount)
      .mockReset()
      .mockImplementation(() => {
        const handle = spyAnimation()
        pop_handles.push(handle)
        return handle
      })
    vi.mocked(placeHero).mockReset()
    vi.mocked(placeScore).mockReset()
    vi.mocked(releaseScore).mockReset()
    vi.mocked(restScore).mockReset()
    vi.mocked(measureScore).mockReset().mockReturnValue(POSE)
  })

  test('renders one bar segment per rating, sized by its final count and tagged with its rating', () => {
    const wrapper = mountScore()

    SEGMENTS.forEach((segment) => {
      const bar = testidEl(wrapper, `session-payout__bar-${segment.key}`)
      expect(bar.attributes('data-rating')).toBe(segment.key)
      expect(bar.element.style.flexGrow).toBe(String(segment.count))
    })
  })

  test('the stats button shows the correct, total, and new counts', () => {
    const wrapper = mountScore({ correct: 5, total: 7, new_count: 3 })

    expect(testidEl(wrapper, 'session-payout__stats-label').text()).toBe(
      'session-payout.stats-button:{"correct":5,"total":7,"new":3}'
    )
  })

  test('pressing the stats button emits open-stats', async () => {
    const wrapper = mountScore({ stage: 'rest' })

    await testidEl(wrapper, 'session-payout__stats-button').trigger('click')

    expect(wrapper.findComponent(PayoutScore).emitted('open-stats')).toHaveLength(1)
  })

  test('the stats button is inert only while the score plays', () => {
    expect(
      testidEl(mountScore({ stage: 'score' }), 'session-payout__stats-button').attributes('inert')
    ).toBeDefined()
    expect(
      testidEl(mountScore({ stage: 'deal' }), 'session-payout__stats-button').attributes('inert')
    ).toBeUndefined()
  })

  describe('score stage', () => {
    test('the hero and every legend count start from zero', () => {
      const wrapper = mountScore()

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":0,"total":7}')
      SEGMENTS.forEach(({ key }) => expect(legendCount(wrapper, key)).toBe('0'))
    })

    test('fills with one crossing per card from the final counts', () => {
      const wrapper = mountScore()

      score().fill()

      expect(fillScore).toHaveBeenCalledWith(scoreCrossings([2, 1, 4, 0]), expect.any(Function))
      expect(fill_run).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__bar').element)
    })

    test('each crossing ticks its legend count, pops it, and plays a tick', async () => {
      const wrapper = mountScore()
      const cross = crossOf()

      cross(2)
      await flushPromises()

      expect(legendCount(wrapper, 'good')).toBe('1')
      expect(popCount).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__legend-good-count').element
      )
      expect(emitSfx).toHaveBeenCalledWith('gesture.tick')
    })

    test('the hero climbs toward correct by one per passing crossing, tough included', async () => {
      const wrapper = mountScore()
      const cross = crossOf()

      cross(0)
      cross(1)
      cross(2)
      await flushPromises()

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":2,"total":7}')
    })

    test('crossings on again leave the hero at zero', async () => {
      const wrapper = mountScore()
      const cross = crossOf()

      cross(0)
      cross(0)
      await flushPromises()

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":0,"total":7}')
    })

    test('dealing every crossing lands the hero exactly on correct', async () => {
      const wrapper = mountScore()
      const cross = crossOf()

      scoreCrossings([2, 1, 4, 0]).forEach(({ segment }) => cross(segment))
      await flushPromises()

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":5,"total":7}')
    })

    test('cancelling mid-fill snaps the hero to the correct prop', async () => {
      const wrapper = mountScore({ correct: 6 })
      const cross = crossOf()
      cross(2)

      score().cancel()
      await flushPromises()

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":6,"total":7}')
    })

    test('a second tick on the same count restarts its pop', () => {
      mountScore()
      const cross = crossOf()

      cross(2)
      cross(2)

      expect(pop_handles[0].kill).toHaveBeenCalledTimes(1)
      expect(pop_handles[1].kill).not.toHaveBeenCalled()
    })

    test('placing puts the dock and the hero at the score pose', () => {
      const wrapper = mountScore()
      const frame = document.createElement('div')

      score().place(frame)

      expect(placeScore).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-dock').element,
        expect.objectContaining({ track: testidEl(wrapper, 'session-payout__bar').element }),
        expect.any(Object)
      )
      expect(placeHero).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-heading').element,
        expect.any(Object)
      )
    })

    test('the morph runs on the dock and fades in the label and the chevron', async () => {
      const wrapper = mountScore()

      await score().morph()

      const [parts] = vi.mocked(morphScore).mock.calls[0]
      expect(parts.chrome).toEqual([
        testidEl(wrapper, 'session-payout__stats-label').element,
        testidEl(wrapper, 'ui-kit-button__icon-right').element
      ])
      expect(vi.mocked(morphScore).mock.results[0].value).toBe(spyAnimation)
    })

    test('with awards the morph slides the dock home to the top', async () => {
      mountScore()
      score().place(document.createElement('div'))

      await score().morph()

      expect(vi.mocked(morphScore).mock.calls[0][1]).toBe(0)
    })

    test('cancelling stops the fill and the pops, lands every count, and releases the score', async () => {
      const wrapper = mountScore()
      const cross = crossOf()
      cross(2)

      score().cancel()
      await flushPromises()

      expect(fill_handle.kill).toHaveBeenCalledTimes(1)
      expect(pop_handles[0].kill).toHaveBeenCalledTimes(1)
      expect(legendCount(wrapper, 'good')).toBe('4')
      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":5,"total":7}')
      expect(releaseScore).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-dock').element,
        expect.any(Object),
        0
      )
    })

    test('unmounting cancels the running fill', () => {
      const wrapper = mountScore()
      score().fill()

      wrapper.unmount()

      expect(fill_handle.kill).toHaveBeenCalled()
    })
  })

  describe('once the score is over', () => {
    test.each(['deal', 'rest', 'cash'])(
      'the hero and legend are gone on the %s stage while the stats button and bar stay',
      (stage) => {
        const wrapper = mountScore({ stage })

        expect(wrapper.find('[data-testid="session-payout__score-heading"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="session-payout__legend"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="session-payout__stats-button"]').exists()).toBe(true)
        expect(wrapper.find('[data-testid="session-payout__bar"]').exists()).toBe(true)
      }
    )

    test('placing outside the score leaves the dock where it rests', () => {
      mountScore({ stage: 'rest' })

      score().place(document.createElement('div'))

      expect(placeScore).not.toHaveBeenCalled()
      expect(placeHero).not.toHaveBeenCalled()
      expect(restScore).not.toHaveBeenCalled()
    })
  })

  describe('with zero awards', () => {
    test('the hero stays at rest, showing the final passed count', () => {
      const wrapper = mountScore({ stage: 'rest', has_awards: false })

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":5,"total":7}')
    })

    test('the hero shows the correct prop even when the segment counts disagree', () => {
      const wrapper = mountScore({ stage: 'rest', has_awards: false, correct: 6 })

      expect(heading(wrapper)).toBe('session-payout.score-heading:{"correct":6,"total":7}')
    })

    test('the legend stays at rest inside the stats button, showing the final counts', () => {
      const wrapper = mountScore({ stage: 'rest', has_awards: false })
      const button = testidEl(wrapper, 'session-payout__stats-button')

      expect(button.find('[data-testid="session-payout__legend"]').exists()).toBe(true)
      expect(legendCount(wrapper, 'good')).toBe('4')
    })

    test('the legend keeps the rating breakdown readable to screen readers', () => {
      const wrapper = mountScore({ stage: 'rest', has_awards: false })

      expect(testidEl(wrapper, 'session-payout__legend').attributes('aria-hidden')).toBeUndefined()
    })

    test('placing at rest puts the hero at the score pose and holds the dock beneath it', () => {
      const wrapper = mountScore({ stage: 'rest', has_awards: false })

      score().place(document.createElement('div'))

      expect(placeHero).toHaveBeenCalledTimes(1)
      expect(placeScore).not.toHaveBeenCalled()
      expect(restScore).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-dock').element,
        POSE.y
      )
    })

    test('the morph keeps the dock beneath the hero instead of sliding it to the top', async () => {
      mountScore({ has_awards: false })
      score().place(document.createElement('div'))

      await score().morph()

      expect(vi.mocked(morphScore).mock.calls[0][1]).toBe(POSE.y)
    })

    test('cancelling releases the score back to its rest beneath the hero', () => {
      const wrapper = mountScore({ has_awards: false })
      score().place(document.createElement('div'))

      score().cancel()

      expect(releaseScore).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-dock').element,
        expect.any(Object),
        POSE.y
      )
    })

    test('the stats label is kept for screen readers only', () => {
      const wrapper = mountScore({ has_awards: false })

      expect(testidEl(wrapper, 'session-payout__stats-label').classes()).toContain('sr-only')
    })

    test('the morph fades in only the chevron', async () => {
      const wrapper = mountScore({ has_awards: false })

      await score().morph()

      const [parts] = vi.mocked(morphScore).mock.calls[0]
      expect(parts.chrome).toEqual([testidEl(wrapper, 'ui-kit-button__icon-right').element])
    })
  })
})
