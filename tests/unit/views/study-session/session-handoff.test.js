import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { viewOf } from '@/views/study-session/machine/session-view'
import { bankingScore, liveSession, studyEntry, studyState } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, powerups: { equipped: [], charges: {} } }

const IDLE = { phase: 'idle' }
const SFX = { kind: 'sfx', id: 'nav.page-forward' }

function live(
  phase = 'studying',
  { queue = [1, 2, 3], served = [], entries, starting_side = 'front', sides = {}, score } = {}
) {
  const decks = [{ id: 1, title: 'Deck', starting_side }]
  const recorded = entries ?? served.map((card_id) => studyEntry(card_id))

  return liveSession({ phase, queue, entries: recorded, sides, decks, score })
}

function stateAt(session, { handoff = IDLE, position } = {}) {
  const ui = position ? { handoff, position } : { handoff }

  return studyState(session, ui)
}

function send(state, event) {
  return step(state, event, CTX)
}

function intend(state, intent) {
  return send(state, { type: 'intent', intent })
}

function land(state) {
  return send(state, { type: 'fling-landed' })
}

function flung(session = live(), grade = Rating.Good) {
  return intend(stateAt(session), { kind: 'grade', grade }).state
}

function entryIds(state) {
  return state.session.record.entries.map((entry) => entry.card_id)
}

const flippingIn = (incoming_id = 2, side = 'front') => ({
  phase: 'flipping-in',
  incoming_id,
  side
})

const dealingIn = (incoming_id = 1, side = 'front') => ({
  phase: 'dealing-in',
  incoming_id,
  side
})

function started(starting_side = 'front') {
  const cover = stateAt(live('cover', { starting_side }))
  const hand = intend(cover, { kind: 'deal' }).state

  return intend(hand, { kind: 'start' }).state
}

const GRADED = live('studying', { served: [1], score: bankingScore() })

const EDITOR_OPEN = { phase: 'study', stage: 'studying', overlay: { kind: 'edit', card_id: 1 } }

describe('fling-landed', () => {
  test('flips the incoming card in once the graded card lands', () => {
    const flying = flung(live(), Rating.Hard)

    expect(entryIds(flying)).toEqual([1])
    expect(flying.session.record.entries[0].result.rating).toBe(Rating.Hard)

    const { state, effects } = land(flying)

    expect(state.session).toBe(flying.session)
    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(effects).toEqual([SFX])
  })

  test('the last card lands idle, its grade having served no card', () => {
    const flying = flung(live('studying', { queue: [1] }))

    expect(flying.session.record.phase).toBe('ending')
    expect(land(flying).state.ui.handoff).toEqual(IDLE)
  })

  test('lands idle once the session has started ending under it', () => {
    const left = intend(flung(), { kind: 'leave' }).state

    expect(left.session.record.phase).toBe('ending')
    expect(land(left).state.ui.handoff).toEqual(IDLE)
  })

  test('the departing card survives the incoming card being moved away mid-flight', () => {
    const flying = flung()
    const outgoing = flying.ui.handoff.outgoing

    const moved = send(flying, { type: 'cards-moved', card_ids: [2], deck_id: 9 }).state

    expect(moved.session.record.queue).toEqual([1, 3])
    expect(moved.ui.handoff).toMatchObject({ phase: 'flinging', outgoing })
    expect(viewOf(moved).departing).toEqual({ card: outgoing, side: 'front' })
    expect(land(moved).state.ui.handoff).toEqual(flippingIn(3))
  })

  test('is ignored outside a fling', () => {
    const at = stateAt(live())

    expect(land(at)).toEqual({ state: at, effects: [] })
  })
})

describe('a landed grade', () => {
  test('flips the incoming card in on its starting side when nothing was earned', () => {
    const session = live('studying', { starting_side: 'back' })

    const { state, effects } = land(flung(session))

    expect(state.ui.handoff).toEqual(flippingIn(2, 'back'))
    expect(effects).toContainEqual(SFX)
  })

  test('flips a random-deck card in on the side rolled for it', () => {
    const session = live('studying', { starting_side: 'random', sides: { 2: 'back' } })

    const { state } = land(flung(session))

    expect(state.ui.handoff).toEqual(flippingIn(2, 'back'))
  })
})

describe('the session moving under a handoff', () => {
  test('a failed save leaves the incoming card and its flip alone', () => {
    const pending = live('studying', { entries: [{ ...studyEntry(1), save: 'pending' }] })
    const at = stateAt(pending, { handoff: flippingIn(2) })

    const { state } = send(at, { type: 'save-settled', card_id: 1, outcome: 'failed' })

    expect(state.session.record.queue).toEqual([1, 2, 3])
    expect(state.ui.handoff).toEqual(flippingIn(2))
  })

  test('ends the handoff when the incoming card is moved away while flipping in', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })

    const { state } = send(at, { type: 'cards-moved', card_ids: [2], deck_id: 9 })

    expect(state.session.record.queue).toEqual([1, 3])
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('entering the summary ends the handoff', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })

    const { state } = intend(at, { kind: 'leave' })

    expect(state.session.record.phase).toBe('summary')
    expect(state.ui.handoff).toEqual(IDLE)
  })
})

describe('a fail whose power-ups fire', () => {
  const CONSOLING = { ...CTX, powerups: { equipped: ['consolation'], charges: {} } }
  const NO_POWER_UPS = CTX
  const BANKED = { type: 'score-banked' }

  const held = (incoming_id = 2, side = 'front') => ({ phase: 'held', incoming_id, side })

  function studying(ctx) {
    const cover = stateAt(live('cover'))
    const hand = step(cover, { type: 'intent', intent: { kind: 'deal' } }, ctx).state
    const begun = step(hand, { type: 'intent', intent: { kind: 'start' } }, ctx).state
    const dealt = send(begun, { type: 'deal-in-done' }).state
    const flipped = send(dealt, { type: 'flip-in-done' }).state

    return send(flipped, { type: 'score-swept' }).state
  }

  function graded(ctx, grade = Rating.Again) {
    const flipped = intend(studying(ctx), { kind: 'flip' }).state

    return intend(flipped, { kind: 'grade', grade }).state
  }

  test('holds the incoming card face down, silent, once the failed card lands', () => {
    const { state, effects } = land(graded(CONSOLING))

    expect(state.ui.handoff).toEqual(held())
    expect(effects).toEqual([])
    expect(viewOf(state).preview_side).toBe('cover')
  })

  test('flips the held card in once the bank finishes', () => {
    const holding = land(graded(CONSOLING)).state

    const { state, effects } = send(holding, BANKED)

    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(state.ui.score.bank).toBe('still')
    expect(effects).toContainEqual(SFX)
    expect(send(state, { type: 'flip-in-done' }).state.ui.handoff).toEqual(IDLE)
  })

  test('refuses a grade, a flip, and a prompt while the card is held', () => {
    const holding = land(graded(CONSOLING)).state

    expect(viewOf(holding).can_edit).toBe(false)
    expect(intend(holding, { kind: 'flip' })).toEqual({ state: holding, effects: [] })
    expect(intend(holding, { kind: 'grade', grade: Rating.Good })).toEqual({
      state: holding,
      effects: []
    })
    expect(intend(holding, { kind: 'delete-cards', target: { kind: 'active' } }).effects).toEqual(
      []
    )
  })

  test('a fail with nothing firing flips the next card in at once', () => {
    const { state, effects } = land(graded(NO_POWER_UPS))

    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(effects).toEqual([SFX])
  })

  test('a pass flips the next card in at once', () => {
    const { state, effects } = land(graded(CONSOLING, Rating.Good))

    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(effects).toEqual([SFX])
  })

  test('a bank that finishes before the card lands holds nothing', () => {
    const banked = send(graded(CONSOLING), BANKED).state

    const { state, effects } = land(banked)

    expect(state.ui.handoff).toEqual(flippingIn(2))
    expect(effects).toEqual([SFX])
  })

  test('leaving mid-hold ends the handoff, and the late bank flips nothing', () => {
    const holding = land(graded(CONSOLING)).state

    const left = intend(holding, { kind: 'leave' }).state
    const { state, effects } = send(left, BANKED)

    expect(left.ui.handoff).toEqual(IDLE)
    expect(state.ui.handoff).toEqual(IDLE)
    expect(effects).not.toContainEqual(SFX)
  })

  test('moving the held card away ends the handoff', () => {
    const holding = land(graded(CONSOLING)).state

    const { state } = send(holding, { type: 'cards-moved', card_ids: [2], deck_id: 9 })

    expect(state.ui.handoff).toEqual(IDLE)
  })
})

describe('flip-in-done', () => {
  test('ends the handoff', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })

    expect(send(at, { type: 'flip-in-done' }).state.ui.handoff).toEqual(IDLE)
  })

  test('is ignored outside a flip-in', () => {
    const at = stateAt(GRADED)

    expect(send(at, { type: 'flip-in-done' }).state).toBe(at)
  })
})

describe('the start', () => {
  test('deals the first card in on its starting side', () => {
    expect(started('back').ui.handoff).toEqual(dealingIn(1, 'back'))
  })

  test('deal-in-done flips the dealt card in', () => {
    const { state, effects } = send(started('back'), { type: 'deal-in-done' })

    expect(state.ui.handoff).toEqual(flippingIn(1, 'back'))
    expect(effects).toEqual([SFX])
  })

  test('deal-in-done is ignored outside a deal-in', () => {
    const at = stateAt(GRADED)

    expect(send(at, { type: 'deal-in-done' })).toEqual({ state: at, effects: [] })
  })

  test('ends the deal-in when the dealt card is moved away', () => {
    const { state } = send(started(), { type: 'cards-moved', card_ids: [1], deck_id: 9 })

    expect(state.session.record.queue).toEqual([2, 3])
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('leaving mid-deal-in ends the handoff', () => {
    const { state } = intend(started(), { kind: 'leave' })

    expect(state.ui.handoff).toEqual(IDLE)
  })
})

describe('grade intent', () => {
  test('flings the active card while idle', () => {
    expect(intend(stateAt(live()), { kind: 'grade', grade: Rating.Easy }).effects).toContainEqual({
      kind: 'fling',
      grade: Rating.Easy
    })
  })

  test.each([
    ['mid-handoff', () => stateAt(live(), { handoff: flippingIn(1) })],
    ['mid-deal-in', () => started()],
    ['mid-fling', () => flung()],
    ['on the cover', () => stateAt(live('cover'))],
    ['in the ending hold', () => stateAt(live('ending'))],
    ['over the editor', () => stateAt(live(), { position: EDITOR_OPEN })]
  ])('is refused %s', (_name, at) => {
    const state = at()

    expect(intend(state, { kind: 'grade', grade: Rating.Good })).toEqual({ state, effects: [] })
  })
})

describe('gating card actions while a handoff runs', () => {
  test.each([
    ['flinging', () => flung()],
    ['dealing in', () => started()],
    ['flipping in', () => stateAt(live(), { handoff: flippingIn(1) })]
  ])('%s blocks edit, move, and delete', (_name, stateOf) => {
    const at = stateOf()

    expect(viewOf(at).can_edit).toBe(false)
    expect(intend(at, { kind: 'edit' }).state).toBe(at)
  })

  test.each([
    ['flinging', () => flung()],
    ['dealing in', () => started()],
    ['flipping in', () => stateAt(GRADED, { handoff: flippingIn() })]
  ])('%s refuses a flip and a prompt on the active card', (_name, stateOf) => {
    const at = stateOf()

    expect(intend(at, { kind: 'flip' })).toEqual({ state: at, effects: [] })
    expect(intend(at, { kind: 'delete-cards', target: { kind: 'active' } }).effects).toEqual([])
    expect(intend(at, { kind: 'move-cards', target: { kind: 'active' } }).effects).toEqual([])
  })

  test('an idle stage flips and prompts on the active card', () => {
    const at = stateAt(live())

    expect(intend(at, { kind: 'flip' }).state.ui.flip).toEqual({ card_id: 1, side: 'back' })
    expect(intend(at, { kind: 'delete-cards', target: { kind: 'active' } }).effects).toEqual([
      { kind: 'confirm-delete', card_ids: [1] }
    ])
  })

  test('an idle stage allows them', () => {
    const at = stateAt(live())

    expect(viewOf(at).can_edit).toBe(true)
    expect(intend(at, { kind: 'edit' }).state.ui.position.overlay).toEqual({
      kind: 'edit',
      card_id: 1
    })
  })
})

describe('leaving mid-fling', () => {
  test.each(['leave', 'back', 'dismiss'])('%s only leaves, letting the card fly on', (kind) => {
    const flying = flung()
    const { state, effects } = intend(flying, { kind })

    expect(entryIds(state)).toEqual([1])
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toBe(flying.ui.handoff)
    expect(effects.filter((effect) => effect.kind === 'persist')).toHaveLength(1)
  })

  test('leaving mid-flip-in grades nothing more', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })

    expect(entryIds(intend(at, { kind: 'leave' }).state)).toEqual([1])
  })
})

describe('preview view', () => {
  test('previews the next card face down while idle', () => {
    const view = viewOf(stateAt(live()))

    expect(view.preview_card?.id).toBe(2)
    expect(view.preview_side).toBe('cover')
    expect(view.handing_off).toBe(false)
  })

  test('previews the incoming card under the departing one mid-fling', () => {
    const view = viewOf(flung())

    expect(view.preview_card?.id).toBe(2)
    expect(view.active_card?.id).toBe(2)
    expect(view.departing?.card.id).toBe(1)
    expect(view.handing_off).toBe(false)
  })

  test('previews the incoming card through the handoff, on its flip side', () => {
    const view = viewOf(stateAt(GRADED, { handoff: flippingIn(2, 'back') }))

    expect(view.preview_card?.id).toBe(2)
    expect(view.preview_side).toBe('back')
    expect(view.handing_off).toBe(true)
  })

  test('previews the dealt card face down through the deal-in', () => {
    const view = viewOf(started('back'))

    expect(view.preview_card?.id).toBe(1)
    expect(view.preview_side).toBe('cover')
    expect(view.handing_off).toBe(true)
  })

  test('has nothing to preview behind the last card', () => {
    expect(viewOf(stateAt(live('studying', { queue: [1] }))).preview_card).toBeUndefined()
  })
})
