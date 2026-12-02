import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/components/rewards/session-payout/payout-award-stack.vue'

const { motions, by_kind, motion_store, builders } = vi.hoisted(() => {
  const motions = []
  const by_kind = {}
  const motion_store = {
    prefers_reduced_motion: false,
    quiet: false,
    factors: { finish_live: 0, finish_resident: 0 }
  }

  function fakeAnimation(handle) {
    return {
      then: (cb) => handle.done.then(() => cb?.()),
      eventCallback: (name, fn) => {
        if (name === 'onInterrupt') handle.interrupt = fn
      },
      progress: () => (handle.finished ? 1 : 0),
      kill: handle.cancel
    }
  }

  function fake(kind) {
    return vi.fn((...args) => (el) => {
      const handle = { kind, args, el, finished: false }
      handle.cancel = vi.fn(() => handle.interrupt?.())
      handle.done = new Promise((resolve) => {
        handle.resolve = () => {
          handle.finished = true
          resolve()
        }
      })
      motions.push(handle)
      ;(by_kind[kind] ??= []).push(handle)
      return fakeAnimation(handle)
    })
  }

  const builders = {
    dealAward: fake('deal'),
    liftAward: fake('lift'),
    swapAward: fake('swap'),
    peekAward: fake('peek'),
    pushBackAward: fake('push'),
    cashAward: fake('cash')
  }

  return { motions, by_kind, motion_store, builders }
})

vi.mock('@/utils/animations/payout-awards', async (importOriginal) => ({
  ...(await importOriginal()),
  ...builders,
  lowerStack: vi.fn(),
  riseStack: vi.fn(() => ({ progress: () => 1, kill: vi.fn() })),
  placeAward: vi.fn(),
  releaseAward: vi.fn()
}))

const { STACK_LABELS, STACK_APPEARANCES } = vi.hoisted(() => ({
  STACK_LABELS: {
    'test.first': 'session-payout.legend.hard',
    'test.second': 'session-payout.legend.good',
    'test.third': 'session-payout.legend.easy'
  },
  STACK_APPEARANCES: {
    'test.first': { palette: 'teal', finish: 'plain' },
    'test.second': { palette: 'teal', finish: 'foil' },
    'test.third': { palette: 'pink', finish: 'foil' }
  }
}))

vi.mock('@/components/rewards/session-payout/payout', async (importOriginal) => {
  const original = await importOriginal()

  return {
    ...original,
    payoutLabelOf: (key) => STACK_LABELS[key] ?? original.payoutLabelOf(key)
  }
})

vi.mock('@/components/rewards/reward-card/appearance', async (importOriginal) => {
  const original = await importOriginal()

  return {
    ...original,
    appearanceOf: (key) => STACK_APPEARANCES[key] ?? original.appearanceOf(key)
  }
})

vi.mock('@/utils/animations/card-tilt', () => ({
  tiltCard: vi.fn(),
  untiltCard: vi.fn()
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion_store }))
vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

import { lowerStack, placeAward, releaseAward } from '@/utils/animations/payout-awards'
import { tiltCard, untiltCard } from '@/utils/animations/card-tilt'
import { emitHoverSfx, emitSfx } from '@/sfx/bus'

const PASS_CLIP = { key: 'test.first', amount: 3 }
const CLOSE_CALL = { key: 'test.second', amount: 2 }

let exposed

const Host = defineComponent({
  props: { awards: Array, is_dealt: Boolean },
  setup(props) {
    return () =>
      h(PayoutAwardStack, {
        awards: props.awards,
        is_dealt: props.is_dealt,
        ref: (instance) => {
          exposed = instance
        }
      })
  }
})

function stack() {
  return exposed
}

const mountStack = mountFactory(Host, {
  awards: [PASS_CLIP, CLOSE_CALL],
  is_dealt: false
})

const THREE = [PASS_CLIP, CLOSE_CALL, { key: 'test.third', amount: 3 }]
const KEYS = ['test.first', 'test.second', 'test.third']

const AWARD_TESTID = Object.fromEntries(KEYS.map((key) => [key, `session-payout__award-${key}`]))

function card(wrapper, key) {
  return testidEl(wrapper, AWARD_TESTID[key])
}

function zIndex(wrapper, key) {
  return card(wrapper, key).element.style.zIndex
}

function frontOf(wrapper, key) {
  return testidEl(card(wrapper, key), 'session-payout__award-card').attributes('data-front')
}

function frontKey(wrapper) {
  return KEYS.find((key) => frontOf(wrapper, key) === 'true')
}

function zOrder(wrapper) {
  return [...KEYS].sort((a, b) => Number(zIndex(wrapper, b)) - Number(zIndex(wrapper, a)))
}

function ofKind(kind) {
  return by_kind[kind] ?? []
}

function depthsByKey(wrapper, kind) {
  return Object.fromEntries(
    ofKind(kind).map((motion) => [
      KEYS.find((key) => card(wrapper, key).element === motion.el),
      motion.args[1]
    ])
  )
}

async function settleAll(kind) {
  ofKind(kind).forEach((motion) => motion.resolve())
  await flushPromises()
}

async function tapAndLand(wrapper, key) {
  await card(wrapper, key).trigger('click')
  await settleAll('lift')
  await settleAll('swap')
}

describe('payout-award-stack', () => {
  beforeEach(() => {
    motions.length = 0
    Object.keys(by_kind).forEach((kind) => delete by_kind[kind])
    motion_store.prefers_reduced_motion = false
    motion_store.quiet = false
    tiltCard.mockClear()
    untiltCard.mockClear()
    Object.values(builders).forEach((builder) => builder.mockClear())
    lowerStack.mockReset()
    placeAward.mockClear()
    releaseAward.mockClear()
    emitSfx.mockClear()
    emitHoverSfx.mockClear()
  })

  describe('rendering', () => {
    test('renders nothing when there are no awards', () => {
      const wrapper = mountStack({ awards: [] })

      expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
    })

    test('renders one card per award with its count', () => {
      const wrapper = mountStack({ awards: THREE })

      expect(testidEl(card(wrapper, 'test.first'), 'payout-card-paperclips__amount').text()).toBe(
        '3'
      )
      expect(testidEl(card(wrapper, 'test.second'), 'payout-card-paperclips__amount').text()).toBe(
        '2'
      )
      expect(testidEl(card(wrapper, 'test.third'), 'payout-card-paperclips__amount').text()).toBe(
        '3'
      )
    })

    test.each([
      ['test.first', 'Tough'],
      ['test.second', 'Good'],
      ['test.third', 'Easy']
    ])('the %s card shows its own name', (key, label) => {
      const wrapper = mountStack({ awards: THREE })

      expect(
        testidEl(card(wrapper, key), 'session-payout__award-card').attributes('aria-label')
      ).toBe(label)
    })

    test('the session score card shows the paid-out label in the plain teal look', () => {
      const wrapper = mountStack({ awards: [{ key: 'study.session_score', amount: 2 }] })
      const reward = testidEl(
        testidEl(wrapper, 'session-payout__award-study.session_score'),
        'session-payout__award-card'
      )

      expect(reward.attributes('aria-label')).toBe('Paperclips Paid Out')
      expect(reward.attributes('data-palette')).toBe('teal')
      expect(reward.attributes('data-finish')).toBe('plain')
    })

    test.each([
      ['test.first', 'teal', 'plain'],
      ['test.second', 'teal', 'foil'],
      ['test.third', 'pink', 'foil']
    ])('the %s card wears the %s palette in a %s finish', (key, palette, finish) => {
      const wrapper = mountStack({ awards: THREE })
      const reward = testidEl(card(wrapper, key), 'session-payout__award-card')

      expect(reward.attributes('data-palette')).toBe(palette)
      expect(reward.attributes('data-finish')).toBe(finish)
    })

    test('the stack gives each card its own tilt and the same reveal delay', () => {
      const wrapper = mountStack({ awards: THREE })
      const styles = THREE.map(
        (award) => testidEl(card(wrapper, award.key), 'session-payout__award-card').element.style
      )

      expect(styles.map((style) => style.getPropertyValue('--card-tilt'))).toEqual([
        '-1.5deg',
        '2.5deg',
        '-3deg'
      ])
      styles.forEach((style) => expect(style.getPropertyValue('--card-reveal-delay')).toBe('0.35s'))
    })

    test('only the front card of a dealt stack casts a shadow', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      const shadows = THREE.map((award) =>
        testidEl(
          card(wrapper, award.key),
          'session-payout__award-card'
        ).element.style.getPropertyValue('--card-shadow-depth')
      )

      expect(shadows.filter((shadow) => shadow === 'var(--bevel-xs)')).toHaveLength(1)
      expect(shadows.filter((shadow) => shadow === '0px')).toHaveLength(2)
    })

    test('renders only the awards it is given', () => {
      const wrapper = mountStack({ awards: [CLOSE_CALL] })

      expect(wrapper.findAll('[data-testid^="session-payout__award-test."]')).toHaveLength(1)
      expect(card(wrapper, 'test.first').exists()).toBe(false)
      expect(card(wrapper, 'test.second').exists()).toBe(true)
    })

    test('an undealt card sits at z-index 0; a dealt stack is layered front to back', () => {
      const undealt = mountStack()
      const dealt = mountStack({ is_dealt: true })

      expect(zIndex(undealt, 'test.first')).toBe('0')
      expect(zIndex(undealt, 'test.second')).toBe('0')
      expect(zIndex(dealt, 'test.first')).toBe('1')
      expect(zIndex(dealt, 'test.second')).toBe('2')
    })

    test('before the deal the front-most card is none; once dealt it is the last', () => {
      const undealt = mountStack({ is_dealt: false })
      const dealt = mountStack({ is_dealt: true })

      expect(frontOf(undealt, 'test.first')).toBe('false')
      expect(frontOf(undealt, 'test.second')).toBe('false')
      expect(frontOf(dealt, 'test.first')).toBe('false')
      expect(frontOf(dealt, 'test.second')).toBe('true')
    })
  })

  describe('mount', () => {
    test('lowers the stack on mount while not dealt', () => {
      const wrapper = mountStack({ is_dealt: false })

      expect(lowerStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
    })

    test('does not lower the stack when it mounts already dealt', () => {
      mountStack({ is_dealt: true })

      expect(lowerStack).not.toHaveBeenCalled()
    })
  })

  describe('tapping a card', () => {
    test('every card is a button', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      KEYS.forEach((key) => expect(card(wrapper, key).element.tagName).toBe('BUTTON'))
    })

    test('the front card is the last award and the stack is layered from it', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      expect(frontKey(wrapper)).toBe('test.third')
      expect(zOrder(wrapper)).toEqual(['test.third', 'test.second', 'test.first'])
      expect(zIndex(wrapper, 'test.third')).toBe('3')
      expect(zIndex(wrapper, 'test.first')).toBe('1')
    })

    test('a buried card lifts first and the order waits for the lift to finish', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')

      expect(ofKind('lift')).toHaveLength(1)
      expect(ofKind('lift')[0].el).toBe(card(wrapper, 'test.first').element)
      expect(frontKey(wrapper)).toBe('test.third')
      expect(ofKind('swap')).toHaveLength(0)
    })

    test('after the lift the tapped card is front and the rest keep their order', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')
      await settleAll('lift')

      expect(frontKey(wrapper)).toBe('test.first')
      expect(zOrder(wrapper)).toEqual(['test.first', 'test.third', 'test.second'])
      expect(zIndex(wrapper, 'test.first')).toBe('3')
    })

    test('every card is settled into its new depth, then released when the settle ends', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')
      await settleAll('lift')

      expect(ofKind('swap').map((motion) => motion.el)).toEqual(
        ['test.first', 'test.third', 'test.second'].map((key) => card(wrapper, key).element)
      )
      expect(releaseAward).not.toHaveBeenCalled()

      await settleAll('swap')

      expect(releaseAward).toHaveBeenCalledTimes(3)
    })

    test('tapping the front card does nothing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.third').trigger('click')
      await flushPromises()

      expect(motions).toHaveLength(0)
      expect(frontKey(wrapper)).toBe('test.third')
    })

    test('taps are ignored while a lift is in flight', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')
      await card(wrapper, 'test.second').trigger('click')

      expect(ofKind('lift')).toHaveLength(1)
    })

    test('taps are ignored while the rest are settling', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')
      await settleAll('lift')
      await card(wrapper, 'test.second').trigger('click')

      expect(ofKind('lift')).toHaveLength(1)
      expect(frontKey(wrapper)).toBe('test.first')
    })

    test('taps work again once the settle finishes', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await tapAndLand(wrapper, 'test.first')
      await tapAndLand(wrapper, 'test.second')

      expect(frontKey(wrapper)).toBe('test.second')
      expect(zOrder(wrapper)).toEqual(['test.second', 'test.first', 'test.third'])
    })

    test('an undealt card is disabled and ignores taps', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: false })

      expect(card(wrapper, 'test.first').attributes('disabled')).toBeDefined()

      await card(wrapper, 'test.first').trigger('click')

      expect(motions).toHaveLength(0)
    })

    test('a dealt card is not disabled', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      KEYS.forEach((key) => expect(card(wrapper, key).attributes('disabled')).toBeUndefined())
    })

    test('each button speaks its award name and amount', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      expect(card(wrapper, 'test.first').attributes('aria-label')).toBe('Tough, 3 paperclips')
      expect(card(wrapper, 'test.second').attributes('aria-label')).toBe('Good, 2 paperclips')
      expect(card(wrapper, 'test.third').attributes('aria-label')).toBe('Easy, 3 paperclips')
    })

    test('a button for a single paperclip speaks it in the singular', () => {
      const wrapper = mountStack({
        awards: [{ key: 'test.second', amount: 1 }],
        is_dealt: true
      })

      expect(card(wrapper, 'test.second').attributes('aria-label')).toBe('Good, 1 paperclip')
    })

    test('the card inside keeps its name-only label', () => {
      const wrapper = mountStack({ is_dealt: true })

      expect(card(wrapper, 'test.first').find('[role="img"]').attributes('aria-label')).toBe(
        'Tough'
      )
      expect(card(wrapper, 'test.second').find('[role="img"]').attributes('aria-label')).toBe(
        'Good'
      )
    })
  })

  describe('switch sound', () => {
    test('a tap on a buried card plays the switch sound before the lift lands', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')

      expect(emitSfx).toHaveBeenCalledExactlyOnceWith('payout.switch')
      expect(ofKind('swap')).toHaveLength(0)
    })

    test('tapping the front card plays nothing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.third').trigger('click')

      expect(emitSfx).not.toHaveBeenCalled()
    })

    test('with reduced motion a tap still plays the switch sound', async () => {
      motion_store.prefers_reduced_motion = true
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')

      expect(emitSfx).toHaveBeenCalledExactlyOnceWith('payout.switch')
    })
  })

  describe('hovering a card', () => {
    const MOUSE = { pointerType: 'mouse' }

    function peeksOn(wrapper, key) {
      return ofKind('peek').filter((motion) => motion.el === card(wrapper, key).element)
    }

    test('hovering a buried card raises only that card, with the hover sound', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('pointerenter', MOUSE)

      expect(ofKind('peek')).toHaveLength(1)
      expect(peeksOn(wrapper, 'test.first')[0].args[0]).toEqual({ y: -8, scale: 1 })
      expect(emitHoverSfx).toHaveBeenCalledExactlyOnceWith('ui.hover')
    })

    test('hovering the front card moves nothing and plays nothing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.third').trigger('pointerenter', MOUSE)

      expect(ofKind('peek')).toHaveLength(0)
      expect(emitHoverSfx).not.toHaveBeenCalled()
    })

    test('moving within the raised card does not raise it again', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('pointerenter', MOUSE)
      await card(wrapper, 'test.first').trigger('pointermove', MOUSE)

      expect(ofKind('peek')).toHaveLength(1)
    })

    test('a touch pointer never raises a card', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('pointerenter', { pointerType: 'touch' })

      expect(ofKind('peek')).toHaveLength(0)
    })

    test('leaving a raised card settles it back to its pose and releases it', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('pointerenter', MOUSE)

      await card(wrapper, 'test.first').trigger('pointerleave')
      await settleAll('peek')

      expect(peeksOn(wrapper, 'test.first')[1].args[0]).toEqual({ y: 0, scale: 1 })
      expect(releaseAward).toHaveBeenCalled()
    })

    test('a finished raise is let go, so cancel only stops raises still running', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('pointerenter', MOUSE)
      await settleAll('peek')
      await card(wrapper, 'test.first').trigger('pointerleave')

      stack().cancel()

      const [finished, running] = peeksOn(wrapper, 'test.first')
      expect(finished.cancel).not.toHaveBeenCalled()
      expect(running.cancel).toHaveBeenCalled()
    })

    test('an undealt stack does not raise a hovered card', async () => {
      const wrapper = mountStack({ awards: THREE })

      await card(wrapper, 'test.first').trigger('pointerenter', MOUSE)

      expect(ofKind('peek')).toHaveLength(0)
    })

    test('a switch settles the raised card to its plain pose', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.second').trigger('pointerenter', MOUSE)

      await tapAndLand(wrapper, 'test.first')

      const swap = ofKind('swap').find(
        (motion) => motion.el === card(wrapper, 'test.second').element
      )
      expect(swap.args[0].y).toBeCloseTo(0)
    })

    test('hovering during a switch is ignored until the pointer moves after it', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('click')

      await card(wrapper, 'test.second').trigger('pointerenter', MOUSE)
      await settleAll('lift')
      await settleAll('swap')
      expect(ofKind('peek')).toHaveLength(0)

      await card(wrapper, 'test.second').trigger('pointermove', MOUSE)
      expect(peeksOn(wrapper, 'test.second')).toHaveLength(1)
    })
  })

  describe('tilting the front card', () => {
    function tiltOf(wrapper, key) {
      return testidEl(card(wrapper, key), 'session-payout__award-tilt').element
    }

    function placeCard(wrapper, key) {
      const rect = { left: 0, top: 0, width: 200, height: 400, right: 200, bottom: 400 }

      card(wrapper, key).element.getBoundingClientRect = () => rect
    }

    test('the front card tilts toward the pointer', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      placeCard(wrapper, 'test.third')

      await card(wrapper, 'test.third').trigger('pointermove', {
        pointerType: 'mouse',
        clientX: 150,
        clientY: 100
      })

      expect(tiltCard).toHaveBeenCalledExactlyOnceWith(tiltOf(wrapper, 'test.third'), 0.75, 0.25)
    })

    test('a finger tilts the front card too, and lifting it settles the card', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      placeCard(wrapper, 'test.third')

      await card(wrapper, 'test.third').trigger('pointermove', {
        pointerType: 'touch',
        clientX: 50,
        clientY: 300
      })
      await card(wrapper, 'test.third').trigger('pointerup', { pointerType: 'touch' })

      expect(tiltCard).toHaveBeenCalledExactlyOnceWith(tiltOf(wrapper, 'test.third'), 0.25, 0.75)
      expect(untiltCard).toHaveBeenCalledExactlyOnceWith(tiltOf(wrapper, 'test.third'))
    })

    test('a buried card never tilts', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('pointermove', { pointerType: 'mouse' })

      expect(tiltCard).not.toHaveBeenCalled()
    })

    test('leaving the front card settles it back flat', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.third').trigger('pointermove', { pointerType: 'mouse' })

      await card(wrapper, 'test.third').trigger('pointerleave')

      expect(untiltCard).toHaveBeenCalledExactlyOnceWith(tiltOf(wrapper, 'test.third'))
    })

    test('a quiet motion setting never tilts', async () => {
      motion_store.quiet = true
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.third').trigger('pointermove', { pointerType: 'mouse' })

      expect(tiltCard).not.toHaveBeenCalled()
    })

    test('tilting the front card does not raise it', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.third').trigger('pointermove', { pointerType: 'mouse' })

      expect(ofKind('peek')).toHaveLength(0)
    })
  })

  describe('reduced motion', () => {
    beforeEach(() => {
      motion_store.prefers_reduced_motion = true
    })

    test('a tap reorders at once with no lift or settle', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')

      expect(builders.liftAward).not.toHaveBeenCalled()
      expect(builders.swapAward).not.toHaveBeenCalled()
      expect(frontKey(wrapper)).toBe('test.first')
      expect(zOrder(wrapper)).toEqual(['test.first', 'test.third', 'test.second'])
    })

    test('every card is placed instantly and released', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')

      expect(placeAward).toHaveBeenCalledTimes(3)
      expect(releaseAward).toHaveBeenCalledTimes(3)
    })

    test('the stack is never busy, so the next tap lands straight away', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'test.first').trigger('click')
      await card(wrapper, 'test.second').trigger('click')

      expect(frontKey(wrapper)).toBe('test.second')
    })
  })

  describe('dealing', () => {
    function arrive(index) {
      ofKind('deal')[index].args[2]()
    }

    test('every card gets a deal motion and none is front before the first arrival', () => {
      const wrapper = mountStack({ awards: THREE })

      stack().deal()

      expect(ofKind('deal')).toHaveLength(3)
      expect(frontKey(wrapper)).toBeUndefined()
    })

    test('each arrival takes the front as the order builds', async () => {
      const wrapper = mountStack({ awards: THREE })
      stack().deal()

      arrive(0)
      await flushPromises()
      expect(frontKey(wrapper)).toBe('test.first')

      arrive(1)
      await flushPromises()
      expect(frontKey(wrapper)).toBe('test.second')

      arrive(2)
      await flushPromises()
      expect(frontKey(wrapper)).toBe('test.third')
      expect(zOrder(wrapper)).toEqual(['test.third', 'test.second', 'test.first'])
    })

    test('each arrival pushes the cards already dealt back, never the arriving one', () => {
      const wrapper = mountStack({ awards: THREE })
      stack().deal()

      arrive(0)
      expect(ofKind('push')).toHaveLength(0)

      arrive(1)
      expect(ofKind('push').map((motion) => motion.el)).toEqual([
        card(wrapper, 'test.first').element
      ])

      arrive(2)
      expect(ofKind('push')).toHaveLength(3)
    })

    test('the stack is released once the deal and its pushes finish', async () => {
      mountStack({ awards: THREE })
      const dealt = stack().deal()

      arrive(0)
      arrive(1)
      arrive(2)
      await settleAll('deal')
      await settleAll('push')
      await dealt

      expect(releaseAward).toHaveBeenCalledTimes(3)
    })

    test('a stack cashed mid-deal is not released afterwards', async () => {
      mountStack({ awards: THREE })
      const dealt = stack().deal()
      stack().cash()

      await settleAll('deal')
      await settleAll('cash')
      await dealt

      expect(releaseAward).not.toHaveBeenCalled()
    })
  })

  describe('cashing out', () => {
    test('no card is front while cashing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      stack().cash()
      await flushPromises()

      expect(frontKey(wrapper)).toBeUndefined()
    })

    test('cards are placed at their depths and drop staggered by depth after a tap', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await tapAndLand(wrapper, 'test.first')
      placeAward.mockClear()

      stack().cash()

      expect(placeAward).toHaveBeenCalledTimes(3)
      expect(depthsByKey(wrapper, 'cash')).toEqual({
        'test.first': 0,
        'test.third': 1,
        'test.second': 2
      })
    })

    test('with no tap the front card drops first and the first-dealt last', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      stack().cash()

      expect(depthsByKey(wrapper, 'cash')).toEqual({
        'test.third': 0,
        'test.second': 1,
        'test.first': 2
      })
    })

    test('undealt cards are completed into the order in front, as later arrivals would be', () => {
      const wrapper = mountStack({ awards: THREE })
      stack().deal()
      ofKind('deal')[0].args[2]()

      stack().cash()

      expect(depthsByKey(wrapper, 'cash')).toEqual({
        'test.third': 0,
        'test.second': 1,
        'test.first': 2
      })
    })

    test('taps are ignored while cashing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      stack().cash()
      await card(wrapper, 'test.first').trigger('click')

      expect(builders.liftAward).not.toHaveBeenCalled()
    })
  })

  describe('cancel', () => {
    test('cancels the running motions', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('click')

      stack().cancel()

      expect(ofKind('lift')[0].cancel).toHaveBeenCalled()
    })

    test('a lift finishing after cancel does not reorder or settle', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('click')

      stack().cancel()
      await settleAll('lift')

      expect(frontKey(wrapper)).toBe('test.third')
      expect(ofKind('swap')).toHaveLength(0)
    })

    test('a settle finishing after cancel does not release', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('click')
      await settleAll('lift')

      stack().cancel()
      await settleAll('swap')

      expect(releaseAward).not.toHaveBeenCalled()
    })

    test('cancelling frees the stack so the next tap lifts', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('click')

      stack().cancel()
      await card(wrapper, 'test.second').trigger('click')

      expect(ofKind('lift')).toHaveLength(2)
    })

    test('unmounting cancels running motions', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'test.first').trigger('click')

      wrapper.unmount()

      expect(ofKind('lift')[0].cancel).toHaveBeenCalled()
    })
  })
})
