import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { isCardAway } from '@/views/study-session/machine/session-handoff'
import { viewOf } from '@/views/study-session/machine/session-view'
import {
  DISMISS_OFFER,
  PLAY_DRAW_AGAIN,
  bankingScore,
  chooseOffered,
  liveSession,
  offerRolled,
  restoredState,
  studyEntry,
  studyState,
  withHand
} from '@tests/fixtures/study-session'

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

describe('a card stepping aside for an offer', () => {
  const TOGGLE_POUCH = { kind: 'toggle-pouch' }
  const RETURN_FLIP = { kind: 'sfx', id: 'offer.return-flip' }
  const STOWED = { phase: 'stowed' }
  const RETURNING = { phase: 'returning' }

  const turningUp = (incoming_id = 1, side = 'front') => ({
    phase: 'turning-up',
    incoming_id,
    side
  })

  function handed({ entries = [], starting_side } = {}) {
    const answered = entries.map(({ card_id }) => card_id)
    const queue = [...answered, 1, 2, 3, 4, 5]
    const session = live('studying', { queue, entries, starting_side })

    return withHand(session, { draw_again: 2 })
  }

  function offeredFrom(state) {
    const played = send(state, PLAY_DRAW_AGAIN).state

    return send(played, offerRolled(viewOf(played).active_card.id)).state
  }

  function stowed(options) {
    const at = stateAt(handed(options))

    return offeredFrom(at)
  }

  function returning(options, closing = DISMISS_OFFER) {
    return send(stowed(options), closing).state
  }

  function turning(options, closing) {
    return send(returning(options, closing), { type: 'card-returned' }).state
  }

  function dropped(state, card_id) {
    return send(state, { type: 'cards-moved', card_ids: [card_id], deck_id: 9 })
  }

  const AWAY = [
    ['stowed', () => stowed()],
    ['returning', () => returning()],
    ['turning-up', () => turning()]
  ]

  test('an offer opening stows the card, silent', () => {
    const played = send(stateAt(handed()), PLAY_DRAW_AGAIN).state
    const { state, effects } = send(played, offerRolled())

    expect(played.ui.handoff).toEqual(IDLE)
    expect(state.ui.handoff).toEqual(STOWED)
    expect(effects.filter(({ kind }) => kind === 'sfx')).toEqual([])
  })

  test.each([
    ['dismissed', DISMISS_OFFER, 1],
    ['answered', chooseOffered(3), 3]
  ])('an offer %s sends the card on its way back, silent', (_name, closing, active_id) => {
    const { state, effects } = send(stowed(), closing)

    expect(state.ui.handoff).toEqual(RETURNING)
    expect(viewOf(state).active_card.id).toBe(active_id)
    expect(effects.filter(({ kind }) => kind === 'sfx')).toEqual([])
  })

  test.each([
    ['dismissed', DISMISS_OFFER, 1],
    ['chosen', chooseOffered(3), 3]
  ])('a %s card back in place turns up on its starting side', (_name, closing, incoming_id) => {
    const at = returning({ starting_side: 'back' }, closing)

    const { state, effects } = send(at, { type: 'card-returned' })

    expect(state.ui.handoff).toEqual(turningUp(incoming_id, 'back'))
    expect(effects).toEqual([RETURN_FLIP])
  })

  test('a card back in place once the session is ending rests idle, silent', () => {
    const entries = [{ ...studyEntry(9), save: 'pending' }]
    const ending = intend(returning({ entries }), { kind: 'leave' }).state

    const { state, effects } = send(ending, { type: 'card-returned' })

    expect(ending.session.record.phase).toBe('ending')
    expect(ending.ui.handoff).toEqual(RETURNING)
    expect(state.ui.handoff).toEqual(IDLE)
    expect(effects).toEqual([])
  })

  test('the turn finishing ends the handoff', () => {
    const { state, effects } = send(turning(), { type: 'flip-in-done' })

    expect(state.ui.handoff).toEqual(IDLE)
    expect(effects).toEqual([])
  })

  test.each([
    ['stowed', () => stowed()],
    ['returning', () => returning()]
  ])('a finished flip is ignored while %s', (_name, stateOf) => {
    const at = stateOf()

    expect(send(at, { type: 'flip-in-done' })).toEqual({ state: at, effects: [] })
  })

  test.each([
    ['idle', () => stateAt(handed())],
    ['stowed', () => stowed()],
    ['turning-up', () => turning()]
  ])('card-returned is ignored while %s', (_name, stateOf) => {
    const at = stateOf()

    expect(send(at, { type: 'card-returned' })).toEqual({ state: at, effects: [] })
  })

  test.each(AWAY)('reaching the summary from %s ends the handoff', (_name, stateOf) => {
    const { state } = intend(stateOf(), { kind: 'leave' })

    expect(state.ui.handoff).toEqual(IDLE)
  })

  test.each([
    ['stowed', stowed],
    ['returning', returning],
    ['turning-up', turning]
  ])('reaching the summary with a graded card from %s ends the handoff', (_name, stateOf) => {
    const { state } = intend(stateOf({ entries: [studyEntry(9)] }), { kind: 'leave' })

    expect(state.session.record.phase).toBe('summary')
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test.each(AWAY)('the last card leaving the hand from %s ends the handoff', (_name, stateOf) => {
    const { state } = send(stateOf(), {
      type: 'cards-moved',
      card_ids: [1, 2, 3, 4, 5],
      deck_id: 9
    })

    expect(viewOf(state).active_card).toBeUndefined()
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('the stowed card leaving the hand closes the offer and returns the next card', () => {
    const { state } = dropped(stowed(), 1)

    expect(viewOf(state).pending_choice).toBeNull()
    expect(viewOf(state).active_card.id).toBe(2)
    expect(state.ui.handoff).toEqual(RETURNING)
  })

  test('the returning card leaving the hand turns the next card up in its place', () => {
    const { state } = dropped(returning(), 1)

    expect(state.ui.handoff).toEqual(RETURNING)
    expect(send(state, { type: 'card-returned' }).state.ui.handoff).toEqual(turningUp(2))
  })

  test('the turning card leaving the hand ends the handoff', () => {
    const { state } = dropped(turning(), 1)

    expect(viewOf(state).active_card.id).toBe(2)
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('another card leaving the hand lets the turn run on', () => {
    expect(dropped(turning(), 5).state.ui.handoff).toEqual(turningUp())
  })

  test('a summary with an offer left open stays idle', () => {
    const summary = intend(stowed({ entries: [studyEntry(9)] }), { kind: 'leave' }).state

    const { state } = send(summary, { type: 'grade-primed', grade: Rating.Good })

    expect(state.session.record.phase).toBe('summary')
    expect(state.session.record.round.powerups.pending.open).toBe(true)
    expect(state.ui.handoff).toEqual(IDLE)
  })

  test('a session restored with its offer open starts stowed, its late deal-in ignored', () => {
    const at = stateAt(withHand(live('studying', { queue: ['1', '2', '3', '4', '5'] })))
    const state = restoredState(offeredFrom(at).session, CTX)

    expect(viewOf(state).pending_choice?.key).toBe('draw_again')
    expect(state.ui.handoff).toEqual(STOWED)
    expect(send(state, { type: 'deal-in-done' })).toEqual({ state, effects: [] })
  })

  test.each([
    ['delete', { kind: 'delete-cards', target: { kind: 'active' } }, 'confirm-delete'],
    ['move', { kind: 'move-cards', target: { kind: 'active' } }, 'pick-move-target']
  ])('a %s is allowed only while stowed', (_name, intent, kind) => {
    expect(intend(stowed(), intent).effects).toEqual([expect.objectContaining({ kind })])
    expect(intend(returning(), intent).effects).toEqual([])
    expect(intend(turning(), intent).effects).toEqual([])
  })

  test.each(AWAY)('refuses a flip, a grade, and an edit while %s', (_name, stateOf) => {
    const at = stateOf()

    expect(viewOf(at).can_edit).toBe(false)
    expect(intend(at, { kind: 'flip' })).toEqual({ state: at, effects: [] })
    expect(intend(at, { kind: 'grade', grade: Rating.Good })).toEqual({ state: at, effects: [] })
    expect(intend(at, { kind: 'edit' })).toEqual({ state: at, effects: [] })
  })

  test.each([
    ['returning', () => returning()],
    ['turning-up', () => turning()]
  ])('refuses another play while %s', (_name, stateOf) => {
    const at = stateOf()

    expect(viewOf(at).hand_playable).toEqual({})
    expect(send(at, PLAY_DRAW_AGAIN)).toEqual({ state: at, effects: [] })
  })

  test('the pouch button cancels the offer, then closes the pouch through the return', () => {
    const pouched = intend(stateAt(handed()), TOGGLE_POUCH).state
    const open = offeredFrom(pouched)

    const cancelled = intend(open, TOGGLE_POUCH).state
    const closed = intend(cancelled, TOGGLE_POUCH).state

    expect(viewOf(open).pouch_open).toBe(true)
    expect(viewOf(cancelled).pending_choice).toBeNull()
    expect(viewOf(cancelled).pouch_open).toBe(true)
    expect(viewOf(closed).pouch_open).toBe(false)
    expect(closed.ui.handoff).toEqual(RETURNING)
  })

  test.each([
    ['returning', () => returning()],
    ['turning-up', () => turning()]
  ])('the pouch opens and closes while %s', (_name, stateOf) => {
    const at = stateOf()
    const opened = intend(at, TOGGLE_POUCH).state
    const closed = intend(opened, TOGGLE_POUCH).state

    expect(viewOf(at).pouch_open).toBe(false)
    expect(viewOf(opened).pouch_open).toBe(true)
    expect(viewOf(closed).pouch_open).toBe(false)
    expect(closed.ui.handoff).toEqual(at.ui.handoff)
  })

  test('only the stow and return phases count as the card being away', () => {
    expect(AWAY.map(([, stateOf]) => isCardAway(stateOf().ui.handoff))).toEqual([true, true, true])
    expect(
      [started(), flung(), land(flung()).state].map(({ ui }) => isCardAway(ui.handoff))
    ).toEqual([false, false, false])
    expect(isCardAway(IDLE)).toBe(false)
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
