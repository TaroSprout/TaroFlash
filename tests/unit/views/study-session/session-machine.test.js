import { startPowerUps } from '@shared/powerups'
import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { INITIAL } from '@/views/study-session/machine/session-state'
import { sessionViewOf, viewOf } from '@/views/study-session/machine/session-view'
import { UNOPENED } from '@/composables/study-session/session-boot'
import {
  bankingScore,
  testStanding,
  liveSession,
  studyEntry,
  studyState,
  withDealt
} from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, powerups: { equipped: [], charges: {} } }

const FORGOTTEN = {
  state: 'Review',
  stability: 1,
  difficulty: 5,
  due: '2025-01-02T00:00:00Z',
  last_review: '2025-01-01T00:00:00Z',
  reps: 3,
  lapses: 0,
  scheduled_days: 1,
  elapsed_days: 0,
  learning_steps: 0
}

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

function live({ phase = 'studying', queue = [1, 2, 3], entries = [], score, decks = DECKS } = {}) {
  const session = liveSession({ phase, queue, entries, score, decks })
  const cards = new Map(session.cards)
  cards.set(1, { id: 1, deck_id: 1, review: FORGOTTEN })

  return { ...session, cards }
}

function idle(session = live()) {
  return studyState(session, { flip: { card_id: 1, side: 'back' }, primed: Rating.Good })
}

function graded(state = idle(), grade = Rating.Good, ctx = CTX) {
  return step(state, { type: 'intent', intent: { kind: 'grade', grade } }, ctx)
}

function land(state, ctx = CTX) {
  return step(state, { type: 'fling-landed' }, ctx)
}

function intend(state, intent, ctx = CTX) {
  return step(state, { type: 'intent', intent }, ctx)
}

function effectsOf(effects, kind) {
  return effects.filter((effect) => effect.kind === kind)
}

describe('INITIAL', () => {
  test('holds the unopened session with an idle, loading UI', () => {
    expect(INITIAL.session).toBe(UNOPENED)
    expect(INITIAL.ui).toEqual({
      position: { phase: 'study', stage: 'loading', overlay: null },
      handoff: { phase: 'idle' },
      flip: null,
      primed: null,
      start_held: false,
      payout: 'deal',
      score: { bank: 'still', shown: testStanding({ target: 0 }), arrival: null },
      came_from: null,
      play: { hidden: false, card: null },
      round_return: null
    })
  })

  test('opening it asks for the bootstrap of the deck ids', () => {
    const { state, effects } = step(
      INITIAL,
      { type: 'opened', deck_ids: [1], stored: undefined },
      CTX
    )

    expect(state.session).toMatchObject({ status: 'loading', deck_ids: [1], attempt: 1 })
    expect(effects).toEqual([{ kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
  })
})

describe('a grade', () => {
  test('commits the review at its intent, saving the card while it flies', () => {
    const { state, effects } = graded(idle(), Rating.Good, CTX)

    expect(state.session.record.entries).toMatchObject([{ card_id: 1, save: 'pending' }])
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'save' }))
    expect(effectsOf(effects, 'persist')).toHaveLength(1)
    expect(effects).toContainEqual({ kind: 'fling', grade: Rating.Good })
  })

  test('holds the departing card on the side it showed', () => {
    const before = idle()
    const { state } = graded(before)

    expect(state.ui.handoff).toEqual({
      phase: 'flinging',
      outgoing: sessionViewOf(before.session).active_card,
      side: 'back'
    })
  })

  test('grades at the clock of its step', () => {
    const { state } = graded()

    expect(state.session.record.entries[0].review.last_review).toEqual(NOW)
  })

  test('clears the primed grade and the flip of the graded card', () => {
    const { state } = graded()

    expect(state.ui.primed).toBeNull()
    expect(state.ui.flip).toBeNull()
  })

  test('is refused while a card is still in flight', () => {
    const flying = graded().state

    expect(graded(flying)).toEqual({ state: flying, effects: [] })
  })

  test('relearns a forgotten card ten minutes out', () => {
    const { state } = graded(idle(), Rating.Again)

    expect(state.session.record.entries[0].review.due).toEqual(new Date(NOW.getTime() + 600_000))
  })

  test('ignores the pacing a deck carries from the server', () => {
    const paced = [
      {
        ...DECKS[0],
        desired_retention: 70,
        learning_steps: ['1d'],
        relearning_steps: ['1h'],
        max_interval: 3
      }
    ]
    const { state } = graded(idle(live({ decks: paced })))
    const { state: unpaced } = graded(idle())

    expect(state.session.record.entries[0].review).toEqual(unpaced.session.record.entries[0].review)
  })
})

describe('a landed fling', () => {
  test('flips the incoming card in, persisting nothing', () => {
    const { state, effects } = land(graded(idle(), Rating.Good, CTX).state, CTX)

    expect(state.ui.handoff).toEqual({ phase: 'flipping-in', incoming_id: 2, side: 'front' })
    expect(effects).toEqual([{ kind: 'sfx', id: 'nav.page-forward' }])
  })

  test('holds the study page through a summary reached mid-flight, then opens the payout', () => {
    const banking = live({ queue: [1], score: bankingScore() })
    const flying = graded(idle(banking), Rating.Good, CTX).state
    const settled = step(flying, { type: 'save-settled', card_id: 1, outcome: 'saved' }, CTX).state

    expect(settled.session.record.phase).toBe('summary')
    expect(settled.ui.position).toEqual({ phase: 'study', stage: 'studying', overlay: null })
    expect(settled.ui.handoff.phase).toBe('flinging')

    const { state } = land(settled, CTX)

    expect(state.ui.position).toEqual({ phase: 'study', stage: 'studying', overlay: null })
    expect(state.ui.handoff).toEqual({ phase: 'idle' })

    const banked = step(state, { type: 'score-banked' }, CTX).state

    expect(banked.ui.position).toEqual({ phase: 'summary' })
  })
})

describe('the payout entrance', () => {
  function finished() {
    const banking = live({ queue: [1], score: bankingScore() })
    const flying = graded(idle(banking), Rating.Good, CTX).state
    const settled = step(flying, { type: 'save-settled', card_id: 1, outcome: 'saved' }, CTX).state
    const landed = land(settled, CTX).state

    return step(landed, { type: 'score-banked' }, CTX).state
  }

  function payout(state, input) {
    return step(state, input, CTX)
  }

  test('finishing the last card lands the payout on its deal beat', () => {
    expect(finished().ui.payout).toBe('deal')
  })

  test('the deal completing lands the payout at rest, effect-free', () => {
    const dealing = finished()

    const rested = payout(dealing, { type: 'payout-dealt' })

    expect(rested.state.ui.payout).toBe('rest')
    expect(rested.effects).toEqual([])
    expect(rested.state.session).toBe(dealing.session)
  })

  test('a second deal completion at rest changes nothing', () => {
    const rested = payout(finished(), { type: 'payout-dealt' }).state

    expect(payout(rested, { type: 'payout-dealt' }).state).toBe(rested)
  })

  test('a completion mid-study changes nothing', () => {
    const studying = idle()

    const { state } = payout(studying, { type: 'payout-dealt' })

    expect(state).toBe(studying)
  })
})

describe('a finish that banks no clips', () => {
  function kindsOf(effects) {
    return effects.map((effect) => effect.kind)
  }

  test('shows the payout once the last save settles, never exiting', () => {
    const flying = graded(idle(live({ queue: [1] })), Rating.Again, CTX).state
    const { state, effects } = step(
      flying,
      { type: 'save-settled', card_id: 1, outcome: 'saved' },
      CTX
    )
    const kinds = kindsOf(effects)

    expect(state.session.record.phase).toBe('summary')
    expect(kinds).toContain('flush')
    expect(kinds).not.toContain('exit')
    expect(kinds.at(-1)).toBe('persist')
  })

  test('a leave opens the payout', () => {
    const reviewed = live({ entries: [studyEntry(1)] })
    const { state, effects } = intend(studyState(reviewed), { kind: 'leave' })

    expect(state.ui.position).toEqual({ phase: 'summary' })
    expect(kindsOf(effects)).not.toContain('exit')
  })
})

describe('session rewards', () => {
  function passed(firings = []) {
    const queue = [1, 2, 3, 4, 5, 6]
    const entries = [1, 2, 3, 4, 5].map((card_id) => studyEntry(card_id))
    const score = { points: 100, fortune: 1 }
    const powerups = { ...startPowerUps([], {}), firings }
    const session = liveSession({ queue, entries, score, powerups, decks: DECKS })

    return studyState(session)
  }

  test('a grade hands out nothing mid-session', () => {
    const { effects } = graded(idle(), Rating.Good, CTX)

    expect(effectsOf(effects, 'bank-score')).toEqual([])
  })

  test('ending the session banks its score once, ahead of the flush', () => {
    const { state, effects } = intend(passed(), { kind: 'leave' }, CTX)
    const kinds = effects.map((effect) => effect.kind)

    expect(state.session.record.phase).toBe('summary')
    expect(effectsOf(effects, 'bank-score')).toEqual([
      { kind: 'bank-score', key: 'study.round_cleared', clips: 10, session_id: 's1' },
      { kind: 'bank-score', key: 'study.score_ladder', clips: 10, session_id: 's1' }
    ])
    expect(kinds.indexOf('bank-score')).toBeLessThan(kinds.indexOf('flush'))
    expect(kinds.at(-1)).toBe('persist')
  })

  test('ending with a save still pending banks before persisting the completed snapshot', () => {
    const { state, effects } = graded(passed(), Rating.Good, CTX)
    const kinds = effects.map((effect) => effect.kind)
    const [persist] = effectsOf(effects, 'persist')

    expect(state.session.record.phase).toBe('ending')
    expect(persist.snapshot.completed).toBe(true)
    expect(effectsOf(effects, 'bank-score')).toHaveLength(3)
    expect(kinds.indexOf('bank-score')).toBeLessThan(kinds.indexOf('persist'))
  })

  test('ending the session spends the fired power-ups once', () => {
    const { effects } = intend(
      passed([{ card_id: 1, key: 'beginners_luck' }]),
      { kind: 'leave' },
      CTX
    )
    const kinds = effects.map((effect) => effect.kind)

    expect(effects).toContainEqual({
      kind: 'spend',
      key: 'beginners_luck',
      at: { kind: 'finish' },
      session_id: 's1'
    })
    expect(kinds.indexOf('spend')).toBe(kinds.lastIndexOf('spend'))
  })

  test('a finish that banks no clips still spends the fired power-ups', () => {
    const firings = [{ card_id: 1, key: 'beginners_luck' }]
    const score = { points: 0, fortune: 1 }
    const powerups = { ...startPowerUps([], {}), firings }
    const session = liveSession({
      queue: [1, 2],
      entries: [studyEntry(1)],
      score,
      powerups,
      decks: DECKS
    })

    const { state, effects } = intend(studyState(session), { kind: 'leave' }, CTX)

    expect(state.session.record.phase).toBe('summary')
    expect(effectsOf(effects, 'bank-score')).toEqual([])
    expect(effects).toContainEqual({
      kind: 'spend',
      key: 'beginners_luck',
      at: { kind: 'finish' },
      session_id: 's1'
    })
  })
})

describe('leaving mid-fling', () => {
  test('only leaves, letting the already-graded card finish flying', () => {
    const flying = graded().state
    const { state, effects } = intend(flying, { kind: 'leave' })

    expect(state.session.record.entries).toEqual(flying.session.record.entries)
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toBe(flying.ui.handoff)
    expect(effectsOf(effects, 'persist')).toHaveLength(1)
  })
})

describe('prompt answers', () => {
  test('a confirmed delete asks to delete the live cards', () => {
    const session = live()

    const { effects } = step(
      studyState(session),
      { type: 'delete-confirmed', card_ids: [2, 3] },
      CTX
    )

    expect(effects).toEqual([
      { kind: 'delete-cards', cards: [session.cards.get(2), session.cards.get(3)] }
    ])
  })

  test('a move drops only the cards that left their deck', () => {
    const at = studyState(live())

    const { state } = step(at, { type: 'cards-moved', card_ids: [2, 3], deck_id: 1 }, CTX)

    expect(state).toBe(at)
  })

  test('a move to another deck drops the cards in one persist', () => {
    const { state, effects } = step(
      studyState(live()),
      { type: 'cards-moved', card_ids: [2, 3], deck_id: 9 },
      CTX
    )

    expect(state.session.record.queue).toEqual([1])
    expect(effectsOf(effects, 'persist')).toHaveLength(1)
  })
})

describe('edit-face', () => {
  test('over the study editor, saves the edited face and marks the session saving', () => {
    const position = { phase: 'study', stage: 'studying', overlay: { kind: 'edit', card_id: 1 } }
    const session = live()

    const { state, effects } = intend(studyState(session, { position }), {
      kind: 'edit-face',
      side: 'back',
      text: 'Answer'
    })

    expect(state.session.saving).toBe(true)
    expect(effects).toEqual([
      { kind: 'save-card', card: session.cards.get(1), values: { back_text: 'Answer' } }
    ])
  })
})

describe('an input that changes nothing', () => {
  test('returns the very same state', () => {
    const at = studyState(live({ entries: [studyEntry(1)] }))

    expect(step(at, { type: 'flip-in-done' }, CTX)).toEqual({ state: at, effects: [] })
    expect(step(at, { type: 'retried' }, CTX).state).toBe(at)
  })
})

describe('a held start', () => {
  const PENDING = { ...CTX, powerups: null }

  test('a start with the loadout still loading holds and waits for it', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const hand = intend(cover, { kind: 'deal' }).state
    const { state, effects } = intend(hand, { kind: 'start' }, PENDING)

    expect(state.ui.start_held).toBe(true)
    expect(state.session).toBe(hand.session)
    expect(effects).toEqual([{ kind: 'await-loadout' }])
  })

  test('backing out of the hand drops a held start', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const hand = intend(cover, { kind: 'deal' }).state
    const held = intend(hand, { kind: 'start' }, PENDING).state
    const back = intend(held, { kind: 'back' }).state
    const redealt = intend(back, { kind: 'deal' }).state
    const settled = step(redealt, { type: 'loadout-settled' }, CTX).state

    expect(back.ui.start_held).toBe(false)
    expect(settled.session).toBe(redealt.session)
    expect(settled.ui.position.stage).toBe('hand')
  })

  test('the loadout settling with no start held changes nothing', () => {
    const cover = studyState(live({ phase: 'cover' }))

    expect(step(cover, { type: 'loadout-settled' }, CTX)).toEqual({
      state: cover,
      effects: []
    })
  })
})

describe('a hand play', () => {
  const HAND = startPowerUps([], { draw_again: 1 })
  const PLAY = { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } }
  const STUDYING = { phase: 'study', stage: 'studying', overlay: null }

  function handState(ui = {}, { queue = [1, 2, 3, 4, 5], fortune = 1 } = {}) {
    const session = live({ queue })
    const score = { ...session.record.round.score, fortune }
    const record = { ...session.record, round: { ...session.record.round, score, powerups: HAND } }

    return studyState({ ...session, record }, ui)
  }

  function offeredIds(state) {
    return sessionViewOf(state.session).pending_choice?.cards.map(({ card_id }) => card_id) ?? null
  }

  function offered(ctx = CTX) {
    const played = intend(
      handState(),
      { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } },
      ctx
    ).state
    const dealt = { type: 'power-up-rolled', key: 'draw_again', card_id: 1, rolls: [0, 0, 0] }

    return step(played, dealt, ctx).state
  }

  function backInPlace(state) {
    const turning = step(state, { type: 'card-returned' }, CTX).state

    return step(turning, { type: 'flip-in-done' }, CTX).state
  }

  test('asks for an offer on an unrevealed card', () => {
    const { effects } = intend(handState(), {
      kind: 'power-up',
      act: { kind: 'play', key: 'draw_again' }
    })

    expect(effects).toEqual([{ kind: 'roll-power-up', key: 'draw_again', card_id: 1, count: 3 }])
  })

  test('is refused once the card has been flipped', () => {
    const flipped = handState({ flip: { card_id: 1, side: 'back' } })
    const { state, effects } = intend(flipped, {
      kind: 'power-up',
      act: { kind: 'play', key: 'draw_again' }
    })

    expect(state).toBe(flipped)
    expect(effects).toEqual([])
  })

  test.each([
    ['grade', { kind: 'grade', grade: Rating.Good }],
    ['flip', { kind: 'flip' }]
  ])('an open offer holds a %s', (_, intent) => {
    const open = offered()

    expect(intend(open, intent)).toEqual({ state: open, effects: [] })
  })

  test('an open offer holds an edit-face', () => {
    const open = offered()
    const position = { ...STUDYING, overlay: { kind: 'edit', card_id: 1 } }
    const editing = { ...open, ui: { ...open.ui, position } }

    expect(intend(editing, { kind: 'edit-face', side: 'back', text: 'Answer' })).toEqual({
      state: editing,
      effects: []
    })
  })

  test('cancelling the offer frees the flip again once the card is back in place', () => {
    const cancelled = intend(offered(), { kind: 'power-up', act: { kind: 'dismiss' } }).state
    const { state } = intend(backInPlace(cancelled), { kind: 'flip' })

    expect(state.ui.flip).toEqual({ card_id: 1, side: 'back' })
  })

  test('playing from the studying pouch keeps the pouch open and asks for an offer', () => {
    const pouched = intend(handState(), { kind: 'toggle-pouch' }).state
    const { state, effects } = intend(pouched, PLAY)

    expect(viewOf(state).pouch_open).toBe(true)
    expect(state.ui.position).toEqual(pouched.ui.position)
    expect(effects).toEqual([{ kind: 'roll-power-up', key: 'draw_again', card_id: 1, count: 3 }])
  })

  test('an open offer turns the card to its cover and names the played power-up', () => {
    const view = viewOf(offered())

    expect(view.display_side).toBe('cover')
    expect(view.pending_choice?.key).toBe('draw_again')
  })

  test('a grade with the studying pouch open flings the card', () => {
    const pouched = intend(handState(), { kind: 'toggle-pouch' }).state
    const { state, effects } = graded(pouched)

    expect(state.ui.handoff.phase).toBe('flinging')
    expect(effects).toContainEqual({ kind: 'fling', grade: Rating.Good })
  })

  test('a grade is refused while an offer is open', () => {
    const open = offered()

    expect(graded(open)).toEqual({ state: open, effects: [] })
  })

  test('dismissing an offer played from the pouch leaves the pouch open', () => {
    const pouched = intend(handState(), { kind: 'toggle-pouch' }).state
    const played = intend(pouched, PLAY).state
    const dealt = { type: 'power-up-rolled', key: 'draw_again', card_id: 1, rolls: [0, 0, 0] }
    const open = step(played, dealt, CTX).state
    const { state } = intend(open, { kind: 'dismiss' })

    expect(offeredIds(open)).toEqual([2, 3, 4])
    expect(offeredIds(state)).toBeNull()
    expect(viewOf(state).pouch_open).toBe(true)
  })

  test.each([
    [{ kind: 'power-up', act: { kind: 'dismiss' } }],
    [{ kind: 'dismiss' }],
    [{ kind: 'toggle-pouch' }],
    [PLAY],
    [{ kind: 'power-up', act: { kind: 'choose', option: 2 } }]
  ])('closing the offer with %j leaves its sounds to the cards', (intent) => {
    const { effects } = intend(offered(), intent)

    expect(effectsOf(effects, 'sfx')).toEqual([])
  })

  test('cancelling the offer turns the card back to its starting side once it has returned', () => {
    const cancelled = intend(offered(), { kind: 'power-up', act: { kind: 'dismiss' } }).state
    const turning = step(cancelled, { type: 'card-returned' }, CTX).state
    const view = viewOf(turning)

    expect(viewOf(cancelled).display_side).toBe('cover')
    expect(view.display_side).toBe('front')
    expect(view.pending_choice).toBeNull()
    expect(viewOf(backInPlace(cancelled)).display_side).toBe('front')
  })

  test('the dealt offer shows three later cards', () => {
    expect(offeredIds(offered())).toEqual([2, 3, 4])
  })

  test('offers every later card when fewer than three are left', () => {
    const short = handState({}, { queue: [1, 2, 3] })
    const { state, effects } = intend(short, PLAY)

    expect(effectsOf(effects, 'roll-power-up')).toEqual([])
    expect(offeredIds(state)).toEqual([2, 3])
  })

  test('is refused on the last card of the hand', () => {
    const start = handState({}, { queue: [1] })
    const { state, effects } = intend(start, PLAY)

    expect(state).toBe(start)
    expect(effects).toEqual([])
    expect(offeredIds(state)).toBeNull()
  })

  test.each([
    ['toggle-pouch', { kind: 'toggle-pouch' }],
    ['dismiss', { kind: 'dismiss' }],
    ['power-up play', { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } }]
  ])('%s with the offer open cancels it without paying', (_, intent) => {
    const open = offered()
    const { state } = intend(open, intent)
    const { record } = state.session

    expect(offeredIds(state)).toBeNull()
    expect(record.round.powerups.played).toEqual([])
    expect(record.round.score.fortune).toBe(1)
    expect(record.queue).toEqual([1, 2, 3, 4, 5])
    expect(state.ui.position).toEqual(STUDYING)
    expect(viewOf(state).hand_charges).toEqual({ draw_again: 1 })
  })

  test('playing again on the same card shows the same offer', () => {
    const cancelled = intend(offered(), { kind: 'toggle-pouch' }).state
    const { state, effects } = intend(backInPlace(cancelled), PLAY)

    expect(effectsOf(effects, 'roll-power-up')).toEqual([])
    expect(offeredIds(state)).toEqual([2, 3, 4])
  })

  test('an open offer holds a swipe of the card', () => {
    const open = offered()
    const { state, effects } = intend(open, { kind: 'grade', grade: Rating.Again })

    expect(state).toBe(open)
    expect(effects).toEqual([])
  })

  test('a pick swaps the picked card in and spends a charge, no Fortune', () => {
    const { state } = intend(offered(), { kind: 'power-up', act: { kind: 'choose', option: 3 } })
    const view = viewOf(state)

    expect(state.session.record.queue).toEqual([3, 2, 1, 4, 5])
    expect(view.active_card.id).toBe(3)
    expect(view.pending_choice).toBeNull()
    expect(view.hand_charges).toEqual({ draw_again: 0 })
    expect(state.session.record.round.score.fortune).toBe(1)
  })

  test('the pouch cannot open while a card is in flight', () => {
    const flinging = graded(handState({ flip: { card_id: 1, side: 'back' } })).state
    const { state } = intend(flinging, { kind: 'toggle-pouch' })

    expect(flinging.ui.handoff.phase).toBe('flinging')
    expect(viewOf(state).pouch_open).toBe(false)
  })

  test('marks Draw Again playable on an unrevealed card at the starting Fortune', () => {
    expect(viewOf(handState()).hand_playable).toEqual({ draw_again: true })
  })

  test.each([
    ['once the card has been flipped', handState({ flip: { card_id: 1, side: 'back' } })],
    ['on the last card of the hand', handState({}, { queue: [1] })],
    ['while an offer is open', offered()]
  ])('marks Draw Again unplayable %s', (_, state) => {
    expect(viewOf(state).hand_playable.draw_again ?? false).toBe(false)
  })

  test('a pick pays for the play under the session id', () => {
    const { state, effects } = intend(offered(), {
      kind: 'power-up',
      act: { kind: 'choose', option: 3 }
    })

    expect(effects).toContainEqual({
      kind: 'spend',
      key: 'draw_again',
      at: { kind: 'play', play: 0, charge: 0 },
      session_id: 's1'
    })
    expect(state.session.record.queue).toEqual([3, 2, 1, 4, 5])
  })
})

describe('a start', () => {
  test('opens the hand with the charges owned at start', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const ctx = { ...CTX, powerups: { equipped: [], charges: { draw_again: 2 } } }
    const hand = intend(cover, { kind: 'deal' }).state
    const { state } = intend(hand, { kind: 'start' }, ctx)

    expect(state.session.record.round.powerups).toEqual(startPowerUps([], { draw_again: 2 }))
  })

  test('remembers the hand as the screen studying came from', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const hand = intend(cover, { kind: 'deal' }).state
    const { state } = intend(hand, { kind: 'start' })

    expect(state.ui.position.stage).toBe('studying')
    expect(state.ui.came_from).toEqual(hand.ui.position)
  })
})

describe('the screen it came from', () => {
  test('starts empty', () => {
    expect(INITIAL.ui.came_from).toBeNull()
  })

  test('moves to the round when the hand is dealt', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const { state } = intend(cover, { kind: 'deal' })

    expect(state.ui.came_from).toEqual(cover.ui.position)
  })

  test('holds through a move that stays on the same screen', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const hand = intend(cover, { kind: 'deal' }).state
    const { state } = intend(hand, { kind: 'toggle-pouch' })

    expect(state.ui.position.overlay).toEqual({ kind: 'pouch' })
    expect(state.ui.came_from).toEqual(cover.ui.position)
  })
})

describe('card traits', () => {
  test('lists the traits each card was dealt with', () => {
    const session = liveSession({ queue: [1, 2, 3] })
    const learning = withDealt(session.record, 1, { learning: true, overdue: true })
    const record = withDealt(learning, 3, { before_interval: 21, hard: true })

    expect(sessionViewOf({ ...session, record }).card_traits).toEqual({
      1: ['learning', 'overdue'],
      2: [],
      3: ['mature', 'hard']
    })
  })

  test('lists the same traits whatever is equipped', () => {
    const bare = liveSession({ queue: [1] })
    const equipped = liveSession({ queue: [1], loadout: ['steady_hand'] })
    const traitsIn = (session) => {
      const record = withDealt(session.record, 1, { learning: true, hard: true })

      return sessionViewOf({ ...session, record }).card_traits
    }

    expect(traitsIn(equipped)).toEqual(traitsIn(bare))
  })

  test('lists none before a session is live', () => {
    expect(sessionViewOf(UNOPENED).card_traits).toEqual({})
  })
})
