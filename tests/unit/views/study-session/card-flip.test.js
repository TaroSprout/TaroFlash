import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { dealtFor, studyState } from '@tests/fixtures/study-session'
import { emptySessionScore } from '@/views/study-session/session-powerups'
import { displaySideOf, flipOn, flipStep, startingSideOf } from '@/views/study-session/card-flip'

const NOW = new Date('2026-03-01T12:00:00Z')

const DECKS = [
  { id: 1, title: 'Front deck', starting_side: 'front' },
  { id: 2, title: 'Back deck', starting_side: 'back' },
  { id: 3, title: 'Random deck', starting_side: 'random' }
]

const CTX = { at: NOW, loadout: [] }

function live(
  phase = 'studying',
  { cards = [{ id: 1, deck_id: 1 }], sides = {}, served = [] } = {}
) {
  const queue = cards.map((card) => card.id)
  const entries = served.map((card_id) => ({ card_id, result: { card_id }, save: 'saved' }))
  const record = {
    session_id: 's1',
    deck_ids: [1, 2, 3],
    queue,
    phase,
    entries,
    score: emptySessionScore(),
    sides,
    loadout: [],
    dealt: dealtFor(queue)
  }
  const by_id = new Map(cards.map((card) => [card.id, card]))

  return { status: 'live', record, cards: by_id, decks: DECKS }
}

function send(state, event) {
  return step(state, event, CTX)
}

function intend(state, kind) {
  return send(state, { type: 'intent', intent: { kind } })
}

function sideOf({ session, ui }) {
  return displaySideOf(session, ui.flip)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('startingSideOf', () => {
  test('a "random" deck reads the side rolled for its card', () => {
    const session = live('studying', { sides: { 1101: 'back', 1102: 'front' } })

    expect(startingSideOf(session, { id: 1101, deck_id: 3 })).toBe('back')
    expect(startingSideOf(session, { id: 1102, deck_id: 3 })).toBe('front')
  })

  test('a "random" card with no roll opens on the front', () => {
    expect(startingSideOf(live(), { id: 1104, deck_id: 3 })).toBe('front')
  })

  test('a "front"/"back" deck ignores any roll and never rolls', () => {
    const random_spy = vi.spyOn(Math, 'random')
    const session = live('studying', { sides: { 1105: 'back', 1106: 'front' } })

    expect(startingSideOf(session, { id: 1105, deck_id: 1 })).toBe('front')
    expect(startingSideOf(session, { id: 1106, deck_id: 2 })).toBe('back')
    expect(random_spy).not.toHaveBeenCalled()
  })

  test('returns "front" when no card is given', () => {
    expect(startingSideOf(live(), undefined)).toBe('front')
  })
})

describe('display side', () => {
  test.each([
    ['front', 1],
    ['back', 2]
  ])('opens on the active card deck side (%s)', (side, deck_id) => {
    const state = studyState(live('studying', { cards: [{ id: 1, deck_id }] }))

    expect(sideOf(state)).toBe(side)
  })

  test('the active side reads the same roll as startingSideOf', () => {
    const card = { id: 1103, deck_id: 3 }
    const session = live('studying', { cards: [card], sides: { 1103: 'back' } })

    expect([sideOf(studyState(session)), startingSideOf(session, card)]).toEqual(['back', 'back'])
  })

  test('shows the cover outside studying', () => {
    expect(sideOf(studyState(live('cover')))).toBe('cover')
  })
})

describe('flip intent', () => {
  test('turns the active card and plays the flip-away sound from its starting side', () => {
    const { state, effects } = intend(studyState(live()), 'flip')

    expect(sideOf(state)).toBe('back')
    expect(effects).toEqual([{ kind: 'sfx', id: 'card.flip-away' }])
  })

  test('flipping back plays the flip-back sound', () => {
    const flipped = intend(studyState(live()), 'flip').state

    const { state, effects } = intend(flipped, 'flip')

    expect(sideOf(state)).toBe('front')
    expect(effects).toEqual([{ kind: 'sfx', id: 'card.flip-back' }])
  })

  test('the sound is relative to a "back" starting side', () => {
    const session = live('studying', { cards: [{ id: 1, deck_id: 2 }] })

    const { state, effects } = intend(studyState(session), 'flip')

    expect(sideOf(state)).toBe('front')
    expect(effects).toEqual([{ kind: 'sfx', id: 'card.flip-away' }])
  })

  test('a flip belongs to its card, so the next card opens on its own deck side', () => {
    const cards = [
      { id: 1, deck_id: 1 },
      { id: 2, deck_id: 2 }
    ]
    const flipped = intend(studyState(live('studying', { cards })), 'flip').state
    const flinging = send(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Good }
    })

    const { state } = send(flinging.state, { type: 'fling-landed' })

    expect(state.session.record.entries.map((entry) => entry.card_id)).toEqual([1])
    expect(sideOf(state)).toBe('back')
  })

  test('with no active card it only plays the sound', () => {
    const initial = studyState(live('studying', { cards: [] }))

    const { state, effects } = intend(initial, 'flip')

    expect(state).toBe(initial)
    expect(effects).toEqual([{ kind: 'sfx', id: 'card.flip-away' }])
  })

  test('does nothing in the ending hold', () => {
    const initial = studyState(live('ending'))

    const { state, effects } = intend(initial, 'flip')

    expect(state).toBe(initial)
    expect(effects).toEqual([])
  })

  test('with a summary editor open it turns the editor, not the study card', () => {
    const editing = { kind: 'editing', card_id: 1, side: 'front' }
    const position = {
      phase: 'summary',
      view: { kind: 'category', category: 'new', mode: editing }
    }
    const initial = studyState(live('summary'), { position })

    const { state, effects } = intend(initial, 'flip')

    expect(state.ui.position.view.mode).toEqual({ ...editing, side: 'back' })
    expect(state.ui.flip).toBeNull()
    expect(effects).toEqual([{ kind: 'sfx', id: 'card.flip-away' }])
  })
})

describe('flipStep', () => {
  test('turns the active card away from its starting side', () => {
    const { state, effects } = flipStep(live(), null)

    expect(state).toEqual({ card_id: 1, side: 'back' })
    expect(effects).toEqual([{ kind: 'sfx', id: 'card.flip-away' }])
  })

  test('keeps the flip in the ending hold', () => {
    const flip = { card_id: 1, side: 'back' }

    expect(flipStep(live('ending'), flip)).toEqual({ state: flip, effects: [] })
  })
})

describe('flipOn', () => {
  const FLIP = { card_id: 1, side: 'back' }

  test('drops the flip once a card is served', () => {
    expect(flipOn(FLIP, { facts: [{ kind: 'card-served', card_id: 2 }] })).toBeNull()
  })

  test('keeps the flip while no card is served', () => {
    expect(flipOn(FLIP, { facts: [{ kind: 'bank-score', clips: 1 }] })).toBe(FLIP)
  })
})

describe('start intent', () => {
  test('plays the intro, then starts the session', () => {
    const hand = intend(studyState(live('cover')), 'deal').state
    const { state, effects } = intend(hand, 'start')

    expect(effects[0]).toEqual({ kind: 'sfx', id: 'session.intro' })
    expect(state.session.record.phase).toBe('studying')
  })

  test('drops any flip so the first card opens on its starting side', () => {
    const hand = intend(studyState(live('cover')), 'deal').state
    const flipped = intend(hand, 'flip').state
    expect(flipped.ui.flip).not.toBeNull()

    const { state } = intend(flipped, 'start')

    expect(state.ui.flip).toBeNull()
  })
})

describe('grading resets the flip', () => {
  test('a landed fling returns the graded card to its starting side', () => {
    const flipped = intend(studyState(live()), 'flip').state
    const flinging = send(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Good }
    })

    const { state } = send(flinging.state, { type: 'fling-landed' })

    expect(state.ui.flip).toBeNull()
  })
})
