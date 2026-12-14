import '@/styles/main.css'

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { FSRS, generatorParameters } from 'ts-fsrs'
import { SessionRound } from '@tests/support/views/study-session/sections/session-round/session-round.js'
import {
  mockSessionContext,
  sessionDispatch,
  useStudySessionContext
} from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'
import { testStanding } from '@tests/fixtures/study-session'
import { emitSfx } from '@/sfx/bus'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { screenOf } from '@/views/study-session/machine/session-screen'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const motion = vi.hoisted(() => ({ reduced: true }))

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: motion.reduced })
}))

vi.mock('@/stores/inventory', () => ({
  useInventoryStore: () => ({
    effectiveLoadout: ['steady_hand'],
    pouched: [],
    loadoutFull: false,
    equip: vi.fn(),
    unequip: vi.fn()
  })
}))

const ROUND = screenOf({ phase: 'study', stage: 'cover', overlay: null })
const HAND = screenOf({ phase: 'study', stage: 'hand', overlay: null })

const SCHEDULER = new FSRS(generatorParameters())

const mounted = []
const hosts = []

afterEach(() => {
  motion.reduced = true
  while (mounted.length > 0) mounted.pop().unmount()
  while (hosts.length > 0) hosts.pop().remove()
})

const MID_RUN = {
  stage: 3,
  rounds: [
    { stage: 1, score: 1340, target: 1200 },
    { stage: 2, score: 1340, target: 1200 }
  ]
}

function mount({
  run_climb = MID_RUN,
  standing = testStanding({ target: 1234.9 }),
  screen = ROUND,
  cards = [],
  decks = [],
  viewport = 'desktop',
  insets = { start: 0, end: 0 },
  run_loaded = true,
  round_return = null
} = {}) {
  mockSessionContext({
    view: {
      run_climb,
      standing,
      cards,
      decks,
      run_loaded,
      round_return,
      pouch_open: false,
      overdue_ids: []
    },
    chrome: { screen, move: { from: null, to: screen } },
    decks: { schedulerFor: () => SCHEDULER },
    handles: { registerRoundPath: vi.fn(), unregisterRoundPath: vi.fn() }
  })

  const host = dialogContentHost(insets)
  const wrapper = SessionRound.mount({
    attachTo: host,
    global: {
      stubs: { transition: false },
      provide: { [dialogCardViewportKey]: { value: viewport } }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

function dialogContentHost({ start, end }) {
  const host = document.createElement('div')

  host.style.setProperty('--dialog-inset-start', `${start}px`)
  host.style.setProperty('--dialog-inset-end', `${end}px`)
  host.style.paddingLeft = `${start}px`
  host.style.paddingRight = `${end}px`
  document.body.append(host)
  hosts.push(host)

  return host
}

function centreOf(element) {
  const { left, width } = element.getBoundingClientRect()

  return left + width / 2
}

function lineShown(wrapper) {
  return wrapper.line.element.style.opacity === '1'
}

function liftOf(wrapper, index) {
  return Number(wrapper.lift(index).element.style.getPropertyValue('--round-lift'))
}

function scrollLeftFor(wrapper, index) {
  const path = wrapper.path.element
  const stop = wrapper.stops[index].element

  return path.scrollLeft + centreOf(stop) - centreOf(path)
}

function scrollTo(path, left) {
  Object.defineProperty(path, 'scrollLeft', { configurable: true, get: () => left })
  path.dispatchEvent(new Event('scroll'))
}

describe('SessionRound', () => {
  test("lays out the run's finished rounds, the current round, then a locked round", () => {
    const wrapper = mount()

    expect(wrapper.stop_kinds).toEqual(['finished', 'finished', 'current', 'locked'])
  })

  test('scales a round card added after the path settles down to the side size', async () => {
    const wrapper = mount()
    const { run_climb } = useStudySessionContext().view

    run_climb.value = { stage: 4, rounds: MID_RUN.rounds }
    await vi.waitFor(() => {
      const added = wrapper.stops.at(-1).element.style.getPropertyValue('--round-scale')
      expect(Number(added)).toBeLessThan(1)
    })
  })

  test('finishes the glide to the next round even when a tap scrolls the path elsewhere', async () => {
    const gliding = {
      climb: { stage: 2, rounds: MID_RUN.rounds.slice(0, 1) },
      finished: { stage: 2, score: 1340, target: 1200, cleared: true },
      beat: 'gliding'
    }
    const wrapper = mount({ round_return: gliding })
    sessionDispatch.mockClear()
    const [[handle]] = useStudySessionContext().handles.registerRoundPath.mock.calls

    handle.play('glide')
    await wrapper.stops[0].trigger('click')

    await vi.waitFor(() => expect(sessionDispatch).toHaveBeenCalledWith({ type: 'round-glided' }))
  })

  test('shows no round cards until the run has loaded', () => {
    const wrapper = mount({ run_loaded: false })

    expect(wrapper.stop_kinds).toEqual([])
  })

  test('lays out a fresh run as the current round then a locked round', () => {
    const wrapper = mount({ run_climb: { stage: 1, rounds: [] } })

    expect(wrapper.stop_kinds).toEqual(['current', 'locked'])
  })

  test('numbers each card by its stage and shows a check only on finished rounds', () => {
    const wrapper = mount()
    const numerals = [0, 1, 2].map((index) => wrapper.card(index).numeral.text())
    const checks = [0, 1, 2].map((index) => wrapper.card(index).check.exists())

    expect(numerals).toEqual(['I', 'II', 'III'])
    expect(checks).toEqual([true, true, false])
  })

  test("names each card by its stage's look", () => {
    const wrapper = mount()
    const names = [0, 1, 2].map((index) => wrapper.card(index).name.text())

    expect(names).toEqual(['The Candle', 'The Lone Deck', 'The Crowned Moon'])
  })

  test('tilts an ordinary card by its look and leaves a boss card upright', () => {
    const wrapper = mount()

    expect(wrapper.card(0).tilt).toBe('-2deg')
    expect(wrapper.card(1).tilt).toBe('1.5deg')
    expect(wrapper.card(2).tilt).toBe('0deg')
  })

  test('shows the locked round face down, with no numeral, name or check', () => {
    const wrapper = mount()
    const locked = wrapper.card(3)

    expect(locked.face).toBe('back')
    expect(locked.back.exists()).toBe(true)
    expect(locked.back.attributes('data-boss')).toBeUndefined()
    expect(locked.front.exists()).toBe(false)
    expect(locked.numeral.exists()).toBe(false)
    expect(locked.check.exists()).toBe(false)
    expect(wrapper.stops[3].attributes('aria-label')).toBe('Locked round')
  })

  test('shows a locked boss round on the boss back', () => {
    const wrapper = mount({ run_climb: { stage: 2, rounds: [MID_RUN.rounds[0]] } })

    expect(wrapper.card(2).back.attributes('data-boss')).toBe('true')
    expect(wrapper.stops[2].attributes('aria-label')).toBe('Locked round')
  })

  test("tabs the Gilt Edge boss's front", () => {
    const wrapper = mount({ run_climb: { stage: 6, rounds: [] } })

    expect(wrapper.card(0).tab.text()).toBe('BOSS')
    expect(wrapper.card(0).numeral.text()).toBe('VI')
  })

  test('centres the current round on mount and shows its floored target', async () => {
    const wrapper = mount()

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    expect(centreOf(wrapper.stops[2].element)).toBeCloseTo(centreOf(wrapper.path.element), 0)
    expect(wrapper.line_content.label.text()).toBe('Score at least')
    expect(wrapper.line_content.value.text()).toBe('1,234')
  })

  test('centres the current round on the content area when its insets differ', async () => {
    const wrapper = mount({ viewport: 'mobile', insets: { start: 14, end: 98 } })

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    expect(wrapper.stops[2].attributes('data-centred')).toBeDefined()
    expect(centreOf(wrapper.stops[2].element)).toBeCloseTo(centreOf(wrapper.root.element), 0)
    expect(wrapper.stops[2].element.style.getPropertyValue('--round-scale')).toBe('1')
  })

  test('tapping a round centres it on the content area when its insets differ', async () => {
    const wrapper = mount({ viewport: 'mobile', insets: { start: 14, end: 98 } })

    await wrapper.stops[0].trigger('click')

    await vi.waitFor(() => expect(wrapper.stops[0].attributes('data-centred')).toBeDefined())
    expect(centreOf(wrapper.stops[0].element)).toBeCloseTo(centreOf(wrapper.root.element), 0)
  })

  test('shows no line content while the session has no target', async () => {
    const wrapper = mount({ standing: null })

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    expect(wrapper.line.text()).toBe('')
  })

  test('tapping a finished round centres it and shows its score against its target', async () => {
    const wrapper = mount()

    await wrapper.stops[0].trigger('click')

    await vi.waitFor(() =>
      expect(wrapper.line_content.value.exists() && wrapper.line_content.value.text()).toBe(
        '1,340 / 1,200'
      )
    )
    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
    expect(wrapper.line_content.label.exists()).toBe(false)
  })

  test('tapping the locked round shows only a lock', async () => {
    const wrapper = mount()

    await wrapper.stops[3].trigger('click')

    await vi.waitFor(() => expect(wrapper.line_content.lock.exists()).toBe(true))
    expect(wrapper.line_content.label.exists()).toBe(false)
    expect(wrapper.line_content.value.exists()).toBe(false)
  })

  test('scrolling halfway between two rounds hides the line and lowers both', async () => {
    const wrapper = mount()
    const path = wrapper.path.element

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    const halfway = (path.scrollLeft + scrollLeftFor(wrapper, 1)) / 2
    scrollTo(path, halfway)

    await vi.waitFor(() => expect(Number(wrapper.line.element.style.opacity)).toBeCloseTo(0))
    expect(liftOf(wrapper, 1)).toBeCloseTo(0)
    expect(liftOf(wrapper, 2)).toBeCloseTo(0)
  })

  test('raises a round as it scrolls toward the centre', async () => {
    const wrapper = mount()
    const path = wrapper.path.element

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
    expect(liftOf(wrapper, 2)).toBe(1)
    expect(wrapper.lift(2).element.style.translate).toContain('-36')

    const quarter = path.scrollLeft + (scrollLeftFor(wrapper, 1) - path.scrollLeft) / 4
    scrollTo(path, quarter)

    await vi.waitFor(() => expect(liftOf(wrapper, 2)).toBeCloseTo(0.5))
    expect(Number(wrapper.line.element.style.opacity)).toBeCloseTo(0.5)
    expect(liftOf(wrapper, 1)).toBeCloseTo(0)
  })

  test("swaps the line to the nearer round's once past halfway", async () => {
    const wrapper = mount()
    const path = wrapper.path.element

    await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

    const past_halfway = path.scrollLeft + ((scrollLeftFor(wrapper, 1) - path.scrollLeft) * 3) / 4
    scrollTo(path, past_halfway)

    await vi.waitFor(() => expect(wrapper.line_content.value.text()).toBe('1,340 / 1,200'))
    expect(liftOf(wrapper, 1)).toBeCloseTo(0.5)
  })

  describe('once the hand is dealt', () => {
    const decks = [
      { id: 1, cover_config: { palette: 'green' } },
      { id: 2, cover_config: { palette: 'pink' } }
    ]
    const cards = [
      { id: 10, deck_id: 2 },
      { id: 11, deck_id: 1 },
      { id: 12, deck_id: 2 }
    ]

    test('renders one tile per dealt card', () => {
      const wrapper = mount({ screen: HAND, cards, decks })

      expect(wrapper.hand.tiles).toHaveLength(3)
    })

    test("renders each tile as its deck's card cover, sized to its grid column", () => {
      const wrapper = mount({ screen: HAND, cards, decks })
      wrapper.root.element.parentElement.style.height = '600px'
      const [tile] = wrapper.hand.tiles
      const tile_el = tile.root.element
      const card_el = tile.card.element

      expect(tile.root.attributes('aria-hidden')).toBe('true')
      expect(tile.cover.attributes('data-palette')).toBe('pink')
      expect(card_el.offsetWidth).toBeGreaterThan(0)
      expect(card_el.offsetWidth).toBeCloseTo(tile_el.offsetWidth, 0)
      expect(card_el.offsetHeight).toBeCloseTo((card_el.offsetWidth * 8) / 7, 0)
    })

    test('hides the round path and makes it inert', () => {
      const wrapper = mount({ screen: HAND, cards, decks })
      const layer = wrapper.path_layer.element

      expect(getComputedStyle(layer).display).toBe('none')
      expect(layer.inert).toBe(true)
    })

    test('a Deal flies the cards away without moving the stops the path snaps to', async () => {
      const wrapper = mount({ cards, decks })
      const { screen } = useStudySessionContext().chrome

      await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
      screen.value = HAND
      await vi.waitFor(() => expect(wrapper.hand.tiles).toHaveLength(3))

      expect(wrapper.stops.map((stop) => stop.element.style.transform)).toEqual(['', '', '', ''])
      expect(wrapper.fly(0).element.style.transform).toMatch(/translate\(-?\d/)
      expect(wrapper.fly(2).element.style.transform).toMatch(/translate\(0px, -\d/)
    })

    test('Back returns to the round the player left, lifted, with its line showing', async () => {
      const wrapper = mount({ cards, decks })
      const { screen } = useStudySessionContext().chrome

      await wrapper.stops[0].trigger('click')
      await vi.waitFor(() => expect(wrapper.line_content.value.text()).toBe('1,340 / 1,200'))
      await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

      screen.value = HAND
      await vi.waitFor(() => expect(wrapper.hand.tiles).toHaveLength(3))
      screen.value = ROUND
      await vi.waitFor(() => expect(wrapper.hand.exists).toBe(false))

      expect(getComputedStyle(wrapper.path_layer.element).display).not.toBe('none')
      expect(centreOf(wrapper.stops[0].element)).toBeCloseTo(centreOf(wrapper.path.element), 0)
      expect(wrapper.stops[0].attributes('data-centred')).toBe('true')
      expect(wrapper.line_content.value.text()).toBe('1,340 / 1,200')
      expect(lineShown(wrapper)).toBe(true)
      expect(wrapper.fly(0).element.style.transform).toBe('')
      expect(wrapper.lift(0).element.style.translate).toContain('-36')
    })

    test('Back returns to the round the player left after the path is laid out afresh behind the hand', async () => {
      const wrapper = mount({ cards, decks })
      const { screen } = useStudySessionContext().chrome
      const stage = wrapper.path_layer.element.parentElement

      await wrapper.stops[1].trigger('click')
      await vi.waitFor(() => expect(wrapper.stops[1].attributes('data-centred')).toBe('true'))
      await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))

      screen.value = HAND
      await vi.waitFor(() => expect(wrapper.hand.tiles).toHaveLength(3))
      stage.style.setProperty('--round-gap', '2000px')
      screen.value = ROUND
      await vi.waitFor(() => expect(wrapper.hand.exists).toBe(false))

      expect(centreOf(wrapper.stops[1].element)).toBeCloseTo(centreOf(wrapper.path.element), 0)
      expect(wrapper.stops[1].attributes('data-centred')).toBe('true')
      expect(wrapper.fly(1).element.style.transform).toBe('')
    })

    test('deals the loadout slots in with the tiles', () => {
      const wrapper = mount({ screen: HAND, cards, decks })

      expect(wrapper.hand.loadout.slots).toHaveLength(3)
      expect(wrapper.hand.loadout.slots[0].attributes('data-key')).toBe('steady_hand')
    })

    test('a Deal drops the slots in from above as the tiles rise', async () => {
      motion.reduced = false
      const wrapper = mount({ cards, decks })
      const { screen } = useStudySessionContext().chrome

      await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
      screen.value = HAND

      await vi.waitFor(() => expect(wrapper.hand.loadout.slots).toHaveLength(3))
      const [slot] = wrapper.hand.loadout.slots
      await vi.waitFor(() => expect(slot.element.style.transform).toMatch(/translate.*-/))
      await vi.waitFor(() => expect(slot.element.style.transform).toBe(''), { timeout: 3000 })
    })

    test('the Deal sounds one tile tick under reduced motion', async () => {
      const wrapper = mount({ cards, decks })
      const { screen } = useStudySessionContext().chrome
      vi.mocked(emitSfx).mockClear()

      screen.value = HAND
      await vi.waitFor(() => expect(wrapper.hand.tiles).toHaveLength(3))

      const ticks = vi.mocked(emitSfx).mock.calls.filter(([role]) => role === 'hand.tile')
      expect(ticks).toHaveLength(1)
    })

    test('a Back mid-Deal still returns to the round the player left', async () => {
      motion.reduced = false
      const wrapper = mount({ cards, decks })
      const { screen } = useStudySessionContext().chrome

      await vi.waitFor(() => expect(lineShown(wrapper)).toBe(true))
      screen.value = HAND
      await vi.waitFor(() => expect(wrapper.fly(2).element.style.transform).not.toBe(''))
      screen.value = ROUND

      await vi.waitFor(() => expect(wrapper.hand.exists).toBe(false))
      await vi.waitFor(() => expect(wrapper.fly(2).element.style.transform).toBe(''))
      expect(getComputedStyle(wrapper.path_layer.element).display).not.toBe('none')
      expect(centreOf(wrapper.stops[2].element)).toBeCloseTo(centreOf(wrapper.path.element), 0)
      expect(lineShown(wrapper)).toBe(true)
      await vi.waitFor(() => expect(getComputedStyle(wrapper.line_layer.element).opacity).toBe('1'))
    })

    test('the round screen shows the path and no hand', () => {
      const wrapper = mount({ cards, decks })

      expect(wrapper.hand.exists).toBe(false)
      expect(wrapper.path_layer.element.inert).toBe(false)
    })
  })
})
