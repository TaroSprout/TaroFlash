import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { present, presentFrom } from '@/views/study-session/session-presenter'
import { viewOf } from '@/views/study-session/presenter-view'
import { NO_ANNOUNCEMENTS, enqueueAwards } from '@/views/study-session/award-announcement'
import { reduce } from '@/views/study-session/study-session'
import { arrival, liveSession, studyEntry } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CLOSE = { kind: 'award-close-call', ordinal: 1, recover: false }
const STREAK = { kind: 'award-hot-streak', recover: false }

const IDLE = { phase: 'idle' }
const SFX = { kind: 'sfx', id: 'nav.page-forward' }
const GRADE_GOOD = { kind: 'command', command: { type: 'grade', rating: Rating.Good } }
const LEAVE = { kind: 'command', command: { type: 'leave' } }

function live(
  phase = 'studying',
  { queue = [1, 2, 3], served = [], starting_side = 'front', sides = {} } = {}
) {
  const entries = served.map((card_id) => studyEntry(card_id))
  const decks = [{ id: 1, title: 'Deck', starting_side }]

  return liveSession({ phase, queue, entries, sides, decks })
}

function stateAt(session, { handoff = IDLE, awards = [], position } = {}) {
  const base = presentFrom(session, NOW)
  const announcements = enqueueAwards(NO_ANNOUNCEMENTS, awards)

  return { ...base, handoff, announcements, position: position ?? base.position }
}

function changed(state, session, { awards = [], facts = awards, rewarding = true } = {}) {
  return present(state, arrival(session, { facts, rewarding, at: NOW }))
}

function intend(state, intent) {
  return present(state, { type: 'intent', intent })
}

const flinging = (card_id = 1, grade = Rating.Good) => ({ phase: 'flinging', card_id, grade })
const AWAITING_GRADE = { phase: 'awaiting-grade' }
const served = (card_id = 2) => ({ kind: 'card-served', card_id })
const announcing = (incoming_id = 2) => ({ phase: 'announcing', incoming_id })
const flippingIn = (incoming_id = 2, side = 'front') => ({
  phase: 'flipping-in',
  incoming_id,
  side
})

const GRADED = live('studying', { served: [1] })

describe('fling-started', () => {
  test('an idle stage starts flinging the active card', () => {
    const { state } = present(stateAt(live()), {
      type: 'fling-started',
      card_id: 1,
      grade: Rating.Hard
    })

    expect(state.handoff).toEqual(flinging(1, Rating.Hard))
  })

  test.each([
    ['a card that is not active', live(), IDLE, 2],
    ['the ending hold', live('ending'), IDLE, 1],
    ['a handoff already under way', live(), flippingIn(), 1]
  ])('is ignored for %s', (_name, session, handoff, card_id) => {
    const at = stateAt(session, { handoff })

    expect(present(at, { type: 'fling-started', card_id, grade: Rating.Good }).state).toBe(at)
  })
})

describe('fling-landed', () => {
  test('grades the flung card and awaits the grade', () => {
    const { state, effects } = present(stateAt(live(), { handoff: flinging() }), {
      type: 'fling-landed'
    })

    expect(state.handoff).toEqual(AWAITING_GRADE)
    expect(effects).toEqual([GRADE_GOOD])
  })

  test('the last card goes idle once its grade arrives without a served card', () => {
    const last = live('studying', { queue: [1] })
    const landed = present(stateAt(last, { handoff: flinging() }), { type: 'fling-landed' })

    const { state } = changed(landed.state, live('ending', { queue: [1] }))

    expect(landed.effects).toEqual([GRADE_GOOD])
    expect(state.handoff).toEqual(IDLE)
  })

  test('drops the grade when the flung card is no longer active', () => {
    const dropped = live('studying', { queue: [2, 3] })

    const { state, effects } = present(stateAt(dropped, { handoff: flinging() }), {
      type: 'fling-landed'
    })

    expect(state.handoff).toEqual(IDLE)
    expect(effects).toEqual([])
  })

  test('is ignored outside a fling', () => {
    const at = stateAt(live())

    expect(present(at, { type: 'fling-landed' })).toEqual({ state: at, effects: [] })
  })
})

describe('session-changed during a handoff', () => {
  test('announces the awards the grade earned before the incoming card flips in', () => {
    const { state, effects } = changed(stateAt(live(), { handoff: AWAITING_GRADE }), GRADED, {
      facts: [CLOSE, served()]
    })

    expect(state.handoff).toEqual(announcing(2))
    expect(viewOf(state).announcement).toMatchObject({ key: 'close-call-1' })
    expect(effects).toEqual([])
  })

  test('announces only the award facts among the transition facts', () => {
    const { state } = changed(stateAt(live(), { handoff: AWAITING_GRADE }), GRADED, {
      facts: [served(), CLOSE]
    })

    expect(state.announcements.queue).toMatchObject([{ key: 'close-call-1' }])
  })

  test('flips the incoming card in on its starting side when nothing was earned', () => {
    const graded = live('studying', { served: [1], starting_side: 'back' })

    const { state, effects } = changed(stateAt(live(), { handoff: AWAITING_GRADE }), graded, {
      facts: [served()]
    })

    expect(state.handoff).toEqual(flippingIn(2, 'back'))
    expect(effects).toEqual([SFX])
  })

  test('flips a random-deck card in on the side rolled for it', () => {
    const graded = live('studying', { served: [1], starting_side: 'random', sides: { 2: 'back' } })

    const { state } = changed(stateAt(live(), { handoff: AWAITING_GRADE }), graded, {
      facts: [served()]
    })

    expect(state.handoff).toEqual(flippingIn(2, 'back'))
  })

  test('announces nothing while session rewards are off', () => {
    const { state } = changed(stateAt(live(), { handoff: AWAITING_GRADE }), GRADED, {
      facts: [CLOSE, served()],
      rewarding: false
    })

    expect(state.announcements).toBe(NO_ANNOUNCEMENTS)
    expect(state.handoff.phase).toBe('flipping-in')
  })

  test('a grade arrival that serves no card ends the wait', () => {
    const { state } = changed(stateAt(live(), { handoff: AWAITING_GRADE }), GRADED)

    expect(state.handoff).toEqual(IDLE)
  })

  test('a stop that unserves a re-served incoming card ends its flip', () => {
    const entries = [
      { ...studyEntry(1), save: 'failed' },
      { ...studyEntry(2), save: 'pending' }
    ]
    const studying = live('studying', { queue: [2, 1, 3] })
    const failed = { ...studying, record: { ...studying.record, entries } }
    const stopped = reduce(failed, { type: 'stopped' })

    const { state } = changed(stateAt(failed, { handoff: flippingIn(1) }), stopped.state, {
      facts: stopped.facts
    })

    expect(stopped.facts).toEqual([])
    expect(state.handoff).toEqual(IDLE)
  })

  test('a failed save re-served behind the incoming card leaves its flip alone', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })
    const reserved = live('studying', { queue: [2, 3, 1], served: [] })

    expect(changed(at, reserved).state.handoff).toEqual(flippingIn(2))
  })

  test.each([
    ['announcing', announcing(2)],
    ['flipping in', flippingIn(2)]
  ])('ends the handoff when the incoming card is dropped while %s', (_name, handoff) => {
    const at = stateAt(GRADED, { handoff, awards: [CLOSE] })
    const dropped = live('studying', { queue: [1, 3], served: [1] })

    const { state } = changed(at, dropped)

    expect(state.handoff).toEqual(IDLE)
    expect(viewOf(state).announcement).toMatchObject({ key: 'close-call-1' })
  })

  test('entering the summary ends the handoff and clears the queue', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE, STREAK] })

    const { state } = changed(at, live('summary', { served: [1] }))

    expect(state.handoff).toEqual(IDLE)
    expect(state.announcements).toBe(NO_ANNOUNCEMENTS)
  })

  test('awards earned by the last card play while idle in the ending hold', () => {
    const { state } = changed(stateAt(live('studying', { queue: [1] })), live('ending'), {
      awards: [STREAK]
    })

    expect(state.handoff).toEqual(IDLE)
    expect(viewOf(state).announcement).toMatchObject({ key: 'hot-streak' })
  })
})

describe('announcement-settled', () => {
  test('plays the next queued award before the flip', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE, STREAK] })

    const { state, effects } = present(at, { type: 'announcement-settled' })

    expect(state.handoff).toEqual(announcing(2))
    expect(viewOf(state).announcement).toMatchObject({ key: 'hot-streak' })
    expect(effects).toEqual([])
  })

  test('flips the incoming card in once the last award settles', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE] })

    const { state, effects } = present(at, { type: 'announcement-settled' })

    expect(state.handoff).toEqual(flippingIn(2))
    expect(state.announcements).toBe(NO_ANNOUNCEMENTS)
    expect(effects).toEqual([SFX])
  })

  test('only pops the queue while idle', () => {
    const at = stateAt(live('ending'), { awards: [STREAK] })

    const { state, effects } = present(at, { type: 'announcement-settled' })

    expect(state.handoff).toEqual(IDLE)
    expect(state.announcements).toBe(NO_ANNOUNCEMENTS)
    expect(effects).toEqual([])
  })
})

describe('flip-in-done', () => {
  test('ends the handoff', () => {
    const at = stateAt(GRADED, { handoff: flippingIn(2) })

    expect(present(at, { type: 'flip-in-done' }).state.handoff).toEqual(IDLE)
  })

  test('is ignored outside a flip-in', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE] })

    expect(present(at, { type: 'flip-in-done' }).state).toBe(at)
  })
})

describe('grade intent', () => {
  test('flings the active card while idle', () => {
    expect(intend(stateAt(live()), { kind: 'grade', grade: Rating.Easy }).effects).toEqual([
      { kind: 'fling', grade: Rating.Easy }
    ])
  })

  test.each([
    ['mid-handoff', live(), flippingIn()],
    ['mid-fling', live(), flinging()],
    ['on the cover', live('cover'), IDLE],
    ['in the ending hold', live('ending'), IDLE]
  ])('flings nothing %s', (_name, session, handoff) => {
    expect(intend(stateAt(session, { handoff }), { kind: 'grade', grade: Rating.Good })).toEqual({
      state: stateAt(session, { handoff }),
      effects: []
    })
  })
})

describe('gating card actions while a handoff runs', () => {
  test.each([
    ['flinging', flinging()],
    ['awaiting the grade', AWAITING_GRADE],
    ['announcing', announcing()],
    ['flipping in', flippingIn()]
  ])('%s blocks edit, move, delete, and settings', (_name, handoff) => {
    const at = stateAt(live(), { handoff })

    expect(viewOf(at).can_edit).toBe(false)
    expect(intend(at, { kind: 'edit' }).state).toBe(at)
    expect(intend(at, { kind: 'open-settings' }).state).toBe(at)
  })

  test('an idle stage allows them', () => {
    const at = stateAt(live())

    expect(viewOf(at).can_edit).toBe(true)
    expect(intend(at, { kind: 'open-settings' }).state.position.overlay).toEqual({
      kind: 'settings'
    })
  })
})

describe('leaving mid-fling', () => {
  test.each(['leave', 'back', 'dismiss'])('%s grades the flung card before leaving', (kind) => {
    const { state, effects } = intend(stateAt(live(), { handoff: flinging() }), { kind })

    expect(effects).toEqual([GRADE_GOOD, LEAVE])
    expect(state.handoff).toEqual(IDLE)
  })

  test('a fling whose card is gone leaves without a grade', () => {
    const at = stateAt(live('studying', { queue: [2, 3] }), { handoff: flinging() })

    expect(intend(at, { kind: 'leave' }).effects).toEqual([LEAVE])
  })

  test('leaving mid-announcement grades nothing more', () => {
    const at = stateAt(GRADED, { handoff: announcing(2), awards: [CLOSE] })

    expect(intend(at, { kind: 'leave' }).effects).toEqual([LEAVE])
  })
})

describe('leaving bare studying mid-announcement', () => {
  test('skips the remaining announcements', () => {
    const at = stateAt(live('ending'), { awards: [CLOSE, STREAK] })

    const { state } = intend(at, { kind: 'open-settings' })

    expect(state.position.overlay).toEqual({ kind: 'settings' })
    expect(state.announcements).toBe(NO_ANNOUNCEMENTS)
  })

  test('does not replay them on return', () => {
    const at = stateAt(live('ending'), { awards: [CLOSE] })
    const opened = intend(at, { kind: 'open-settings' }).state

    const { state } = intend(opened, { kind: 'back' })

    expect(state.position.overlay).toBeNull()
    expect(viewOf(state).announcement).toBeNull()
  })
})

describe('preview view', () => {
  test('previews the next card face down while idle', () => {
    const view = viewOf(stateAt(live()))

    expect(view.preview_card?.id).toBe(2)
    expect(view.preview_side).toBe('cover')
    expect(view.handing_off).toBe(false)
  })

  test('keeps previewing the next card mid-fling', () => {
    expect(viewOf(stateAt(live(), { handoff: flinging() })).preview_card?.id).toBe(2)
  })

  test('previews the incoming card through the handoff, on its flip side', () => {
    const view = viewOf(stateAt(GRADED, { handoff: flippingIn(2, 'back') }))

    expect(view.preview_card?.id).toBe(2)
    expect(view.preview_side).toBe('back')
    expect(view.handing_off).toBe(true)
  })

  test('has nothing to preview behind the last card', () => {
    expect(viewOf(stateAt(live('studying', { queue: [1] }))).preview_card).toBeUndefined()
  })
})
