import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

const { motions, by_kind, motion_store, builders } = vi.hoisted(() => {
  const motions = []
  const by_kind = {}
  const motion_store = { prefers_reduced_motion: false }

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

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion_store }))
vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

import { lowerStack, placeAward, releaseAward } from '@/utils/animations/payout-awards'
import { emitHoverSfx, emitSfx } from '@/sfx/bus'

const BASE = { key: 'base', amount: 3 }
const SECOND = { key: 'second', amount: 2 }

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
  awards: [BASE, SECOND],
  is_dealt: false
})

const THREE = [BASE, SECOND, { key: 'extra', amount: 3 }]
const KEYS = ['base', 'second', 'extra']

const AWARD_TESTID = Object.fromEntries(KEYS.map((key) => [key, `session-payout__award-${key}`]))

function card(wrapper, key) {
  return testidEl(wrapper, AWARD_TESTID[key])
}

function zIndex(wrapper, key) {
  return card(wrapper, key).element.style.zIndex
}

function frontOf(wrapper, key) {
  return testidEl(card(wrapper, key), 'payout-card-paperclips').attributes('data-front')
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

    test('renders one card per award with its spoken amount', () => {
      const wrapper = mountStack()

      const base = card(wrapper, 'base')
      const second = card(wrapper, 'second')
      expect(testidEl(base, 'payout-card-paperclips').attributes('aria-label')).toBe(
        'Paperclips Earned: 3'
      )
      expect(testidEl(base, 'payout-card-paperclips__amount').text()).toBe('3')
      expect(testidEl(second, 'payout-card-paperclips').attributes('aria-label')).toBe(
        'Paperclips Earned: 2'
      )
    })

    test('the paperclips label carries the award amount', () => {
      const wrapper = mountStack({ awards: [{ ...BASE, amount: 12 }] })

      expect(testidEl(wrapper, 'payout-card-paperclips').attributes('aria-label')).toBe(
        'Paperclips Earned: 12'
      )
    })

    test('the paperclips card is the teal plain card', () => {
      const wrapper = mountStack()
      const clips = testidEl(card(wrapper, 'base'), 'payout-card-paperclips')

      expect(clips.attributes('data-palette')).toBe('teal')
      expect(clips.attributes('data-finish')).toBe('plain')
    })

    test('the stack sets each card tilt and its reveal delay', () => {
      const wrapper = mountStack()

      KEYS.slice(0, 2).forEach((key) => {
        const style = testidEl(card(wrapper, key), 'payout-card-paperclips').element.style

        expect(style.getPropertyValue('--card-tilt')).toBe('-1.5deg')
        expect(style.getPropertyValue('--card-reveal-delay')).toBe('0.35s')
      })
    })

    test('renders only the awards it is given', () => {
      const wrapper = mountStack({ awards: [SECOND] })

      expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="session-payout__award-second"]').exists()).toBe(true)
    })

    test('an undealt card sits at z-index 0; a dealt stack is layered front to back', () => {
      const undealt = mountStack()
      const dealt = mountStack({ is_dealt: true })

      expect(zIndex(undealt, 'base')).toBe('0')
      expect(zIndex(undealt, 'second')).toBe('0')
      expect(zIndex(dealt, 'base')).toBe('1')
      expect(zIndex(dealt, 'second')).toBe('2')
    })

    test('before the deal the front-most card is none; once dealt it is the last', () => {
      const undealt = mountStack({ is_dealt: false })
      const dealt = mountStack({ is_dealt: true })

      expect(frontOf(undealt, 'base')).toBe('false')
      expect(frontOf(undealt, 'second')).toBe('false')
      expect(frontOf(dealt, 'base')).toBe('false')
      expect(frontOf(dealt, 'second')).toBe('true')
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

      expect(frontKey(wrapper)).toBe('extra')
      expect(zOrder(wrapper)).toEqual(['extra', 'second', 'base'])
      expect(zIndex(wrapper, 'extra')).toBe('3')
      expect(zIndex(wrapper, 'base')).toBe('1')
    })

    test('a buried card lifts first and the order waits for the lift to finish', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')

      expect(ofKind('lift')).toHaveLength(1)
      expect(ofKind('lift')[0].el).toBe(card(wrapper, 'base').element)
      expect(frontKey(wrapper)).toBe('extra')
      expect(ofKind('swap')).toHaveLength(0)
    })

    test('after the lift the tapped card is front and the rest keep their order', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')
      await settleAll('lift')

      expect(frontKey(wrapper)).toBe('base')
      expect(zOrder(wrapper)).toEqual(['base', 'extra', 'second'])
      expect(zIndex(wrapper, 'base')).toBe('3')
    })

    test('every card is settled into its new depth, then released when the settle ends', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')
      await settleAll('lift')

      expect(ofKind('swap').map((motion) => motion.el)).toEqual(
        ['base', 'extra', 'second'].map((key) => card(wrapper, key).element)
      )
      expect(releaseAward).not.toHaveBeenCalled()

      await settleAll('swap')

      expect(releaseAward).toHaveBeenCalledTimes(3)
    })

    test('tapping the front card does nothing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'extra').trigger('click')
      await flushPromises()

      expect(motions).toHaveLength(0)
      expect(frontKey(wrapper)).toBe('extra')
    })

    test('taps are ignored while a lift is in flight', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')
      await card(wrapper, 'second').trigger('click')

      expect(ofKind('lift')).toHaveLength(1)
    })

    test('taps are ignored while the rest are settling', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')
      await settleAll('lift')
      await card(wrapper, 'second').trigger('click')

      expect(ofKind('lift')).toHaveLength(1)
      expect(frontKey(wrapper)).toBe('base')
    })

    test('taps work again once the settle finishes', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await tapAndLand(wrapper, 'base')
      await tapAndLand(wrapper, 'second')

      expect(frontKey(wrapper)).toBe('second')
      expect(zOrder(wrapper)).toEqual(['second', 'base', 'extra'])
    })

    test('an undealt card is disabled and ignores taps', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: false })

      expect(card(wrapper, 'base').attributes('disabled')).toBeDefined()

      await card(wrapper, 'base').trigger('click')

      expect(motions).toHaveLength(0)
    })

    test('a dealt card is not disabled', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      KEYS.forEach((key) => expect(card(wrapper, key).attributes('disabled')).toBeUndefined())
    })

    test('the button has no label of its own; its name comes from the card inside', () => {
      const wrapper = mountStack({ is_dealt: true })

      expect(card(wrapper, 'base').attributes('aria-label')).toBeUndefined()
      expect(card(wrapper, 'second').attributes('aria-label')).toBeUndefined()
      expect(card(wrapper, 'base').find('[role="img"]').attributes('aria-label')).toBe(
        'Paperclips Earned: 3'
      )
      expect(card(wrapper, 'second').find('[role="img"]').attributes('aria-label')).toBe(
        'Paperclips Earned: 2'
      )
    })
  })

  describe('switch sound', () => {
    test('a tap on a buried card plays the switch sound before the lift lands', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')

      expect(emitSfx).toHaveBeenCalledExactlyOnceWith('payout.switch')
      expect(ofKind('swap')).toHaveLength(0)
    })

    test('tapping the front card plays nothing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'extra').trigger('click')

      expect(emitSfx).not.toHaveBeenCalled()
    })

    test('with reduced motion a tap still plays the switch sound', async () => {
      motion_store.prefers_reduced_motion = true
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')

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

      await card(wrapper, 'base').trigger('pointerenter', MOUSE)

      expect(ofKind('peek')).toHaveLength(1)
      expect(peeksOn(wrapper, 'base')[0].args[0]).toEqual({ y: -8, scale: 1 })
      expect(emitHoverSfx).toHaveBeenCalledExactlyOnceWith('ui.hover')
    })

    test('hovering the front card moves nothing and plays nothing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'extra').trigger('pointerenter', MOUSE)

      expect(ofKind('peek')).toHaveLength(0)
      expect(emitHoverSfx).not.toHaveBeenCalled()
    })

    test('moving within the raised card does not raise it again', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('pointerenter', MOUSE)
      await card(wrapper, 'base').trigger('pointermove', MOUSE)

      expect(ofKind('peek')).toHaveLength(1)
    })

    test('a touch pointer never raises a card', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('pointerenter', { pointerType: 'touch' })

      expect(ofKind('peek')).toHaveLength(0)
    })

    test('leaving a raised card settles it back to its pose and releases it', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('pointerenter', MOUSE)

      await card(wrapper, 'base').trigger('pointerleave')
      await settleAll('peek')

      expect(peeksOn(wrapper, 'base')[1].args[0]).toEqual({ y: 0, scale: 1 })
      expect(releaseAward).toHaveBeenCalled()
    })

    test('a finished raise is let go, so cancel only stops raises still running', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('pointerenter', MOUSE)
      await settleAll('peek')
      await card(wrapper, 'base').trigger('pointerleave')

      stack().cancel()

      const [finished, running] = peeksOn(wrapper, 'base')
      expect(finished.cancel).not.toHaveBeenCalled()
      expect(running.cancel).toHaveBeenCalled()
    })

    test('an undealt stack does not raise a hovered card', async () => {
      const wrapper = mountStack({ awards: THREE })

      await card(wrapper, 'base').trigger('pointerenter', MOUSE)

      expect(ofKind('peek')).toHaveLength(0)
    })

    test('a switch settles the raised card to its plain pose', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'second').trigger('pointerenter', MOUSE)

      await tapAndLand(wrapper, 'base')

      const swap = ofKind('swap').find((motion) => motion.el === card(wrapper, 'second').element)
      expect(swap.args[0].y).toBeCloseTo(0)
    })

    test('hovering during a switch is ignored until the pointer moves after it', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('click')

      await card(wrapper, 'second').trigger('pointerenter', MOUSE)
      await settleAll('lift')
      await settleAll('swap')
      expect(ofKind('peek')).toHaveLength(0)

      await card(wrapper, 'second').trigger('pointermove', MOUSE)
      expect(peeksOn(wrapper, 'second')).toHaveLength(1)
    })
  })

  describe('reduced motion', () => {
    beforeEach(() => {
      motion_store.prefers_reduced_motion = true
    })

    test('a tap reorders at once with no lift or settle', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')

      expect(builders.liftAward).not.toHaveBeenCalled()
      expect(builders.swapAward).not.toHaveBeenCalled()
      expect(frontKey(wrapper)).toBe('base')
      expect(zOrder(wrapper)).toEqual(['base', 'extra', 'second'])
    })

    test('every card is placed instantly and released', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')

      expect(placeAward).toHaveBeenCalledTimes(3)
      expect(releaseAward).toHaveBeenCalledTimes(3)
    })

    test('the stack is never busy, so the next tap lands straight away', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      await card(wrapper, 'base').trigger('click')
      await card(wrapper, 'second').trigger('click')

      expect(frontKey(wrapper)).toBe('second')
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
      expect(frontKey(wrapper)).toBe('base')

      arrive(1)
      await flushPromises()
      expect(frontKey(wrapper)).toBe('second')

      arrive(2)
      await flushPromises()
      expect(frontKey(wrapper)).toBe('extra')
      expect(zOrder(wrapper)).toEqual(['extra', 'second', 'base'])
    })

    test('each arrival pushes the cards already dealt back, never the arriving one', () => {
      const wrapper = mountStack({ awards: THREE })
      stack().deal()

      arrive(0)
      expect(ofKind('push')).toHaveLength(0)

      arrive(1)
      expect(ofKind('push').map((motion) => motion.el)).toEqual([card(wrapper, 'base').element])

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
      await tapAndLand(wrapper, 'base')
      placeAward.mockClear()

      stack().cash()

      expect(placeAward).toHaveBeenCalledTimes(3)
      expect(depthsByKey(wrapper, 'cash')).toEqual({ base: 0, extra: 1, second: 2 })
    })

    test('with no tap the front card drops first and the first-dealt last', () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      stack().cash()

      expect(depthsByKey(wrapper, 'cash')).toEqual({ extra: 0, second: 1, base: 2 })
    })

    test('undealt cards are completed into the order in front, as later arrivals would be', () => {
      const wrapper = mountStack({ awards: THREE })
      stack().deal()
      ofKind('deal')[0].args[2]()

      stack().cash()

      expect(depthsByKey(wrapper, 'cash')).toEqual({ extra: 0, second: 1, base: 2 })
    })

    test('taps are ignored while cashing', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })

      stack().cash()
      await card(wrapper, 'base').trigger('click')

      expect(builders.liftAward).not.toHaveBeenCalled()
    })
  })

  describe('cancel', () => {
    test('cancels the running motions', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('click')

      stack().cancel()

      expect(ofKind('lift')[0].cancel).toHaveBeenCalled()
    })

    test('a lift finishing after cancel does not reorder or settle', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('click')

      stack().cancel()
      await settleAll('lift')

      expect(frontKey(wrapper)).toBe('extra')
      expect(ofKind('swap')).toHaveLength(0)
    })

    test('a settle finishing after cancel does not release', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('click')
      await settleAll('lift')

      stack().cancel()
      await settleAll('swap')

      expect(releaseAward).not.toHaveBeenCalled()
    })

    test('cancelling frees the stack so the next tap lifts', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('click')

      stack().cancel()
      await card(wrapper, 'second').trigger('click')

      expect(ofKind('lift')).toHaveLength(2)
    })

    test('unmounting cancels running motions', async () => {
      const wrapper = mountStack({ awards: THREE, is_dealt: true })
      await card(wrapper, 'base').trigger('click')

      wrapper.unmount()

      expect(ofKind('lift')[0].cancel).toHaveBeenCalled()
    })
  })
})
