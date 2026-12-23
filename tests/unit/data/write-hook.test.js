import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})

import { DatabaseBusyError, DatabaseNewerThanAppError } from '@/platform/database'
import {
  NoMemberError,
  useCardBatches,
  useCardWrites,
  useDeckWrites,
  useReviewWrites,
  useStudySessionWrites
} from '@/composables/data'
import { memberState } from '@/stores/member'
import { DeviceUnavailableError, openDevice } from '@/sync'
import { devicePlugin, loggedEntry, openTestDevice } from '@tests/helpers/device-engine.js'
import { unsentEntries } from '@tests/helpers/unsent-changes.js'

const BLOCKED = [
  ['busy', new DatabaseBusyError('locked')],
  ['newer', new DatabaseNewerThanAppError(2, 1)],
  ['failed', new Error('boom')]
]

let db
let device
let mounted

function mountWith(open) {
  const plugin = devicePlugin(open)
  const hooks = () => ({
    decks: useDeckWrites(),
    cards: useCardWrites(),
    card_batches: useCardBatches(),
    reviews: useReviewWrites(),
    sessions: useStudySessionWrites()
  })
  mounted = withSetup(hooks, { plugins: [plugin] })
  return mounted.result
}

function mountReady() {
  return mountWith(() => device.handle)
}

function mountOpening(opener) {
  return mountWith((spec) => openDevice(spec, opener))
}

async function deckOwners() {
  const rows = await db.query('select title, member_id from decks order by rank, member_id')
  return rows.map((row) => [row.title, row.member_id])
}

beforeEach(async () => {
  memberState.id = 'member-a'
  device = await openTestDevice()
  ;({ db } = device)
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  device.handle.close()
  await db.close()
})

describe('the member a write runs for', () => {
  test('is read when the call is made, so a member switch writes as the new member', async () => {
    const { decks } = mountReady()

    await decks.createDeck({ title: 'Before' })
    memberState.id = 'member-b'
    await decks.createDeck({ title: 'After' })

    expect(await deckOwners()).toEqual([
      ['Before', 'member-a'],
      ['After', 'member-b']
    ])
  })

  test('no signed-in member rejects with NoMemberError and writes nothing', async () => {
    const { decks } = mountReady()
    memberState.id = undefined

    await expect(decks.createDeck({ title: 'Nobody' })).rejects.toBeInstanceOf(NoMemberError)

    expect(await db.query('select id from decks')).toEqual([])
  })
})

describe('a database that did not open', () => {
  test.each(BLOCKED)(
    'a %s open rejects with DeviceUnavailableError carrying the status',
    async (status, error) => {
      const { decks } = mountOpening(() => Promise.reject(error))

      const write = decks.createDeck({ title: 'Lost' })

      await expect(write).rejects.toBeInstanceOf(DeviceUnavailableError)
      await expect(write).rejects.toMatchObject({ status })
    }
  )

  test('a write made while the database opens waits for it', async () => {
    let open
    const opening = new Promise((resolve) => (open = resolve))
    const { decks } = mountOpening(() => opening)

    const write = decks.createDeck({ title: 'Early' })
    open(db)

    await expect(write).resolves.toEqual({ id: expect.any(String) })
    expect(await deckOwners()).toEqual([['Early', 'member-a']])
  })
})

describe('the kind write hooks', () => {
  test('deck, card and review calls each reach their write', async () => {
    const { decks, cards, reviews } = mountReady()
    await decks.createDeck({ title: 'Deck' })
    const { args: deck_args } = await loggedEntry(device, 'member-a')
    await cards.createCard({ deck_id: deck_args.id, after: null, before: null })
    const { args: card_args } = await loggedEntry(device, 'member-a')
    const due = new Date('2026-12-20T00:00:00.000Z')

    await decks.editDeck({ id: deck_args.id, fields: { title: 'Renamed' } })
    await cards.editCard({ id: card_args.id, fields: { front_text: 'Front' } })
    await reviews.rateCard({
      card_id: card_args.id,
      reviewed_at: new Date('2026-12-19T00:00:00.000Z'),
      session_id: null,
      card: {
        due,
        stability: 1,
        difficulty: 5,
        elapsed_days: 0,
        scheduled_days: 1,
        reps: 1,
        lapses: 0,
        state: 2
      },
      log: { rating: 3, state: 2, due }
    })
    await reviews.resetDeckReviews({ deck_id: deck_args.id })
    await cards.deleteCard({ id: card_args.id })
    await decks.deleteDeck({ id: deck_args.id })

    const entries = await unsentEntries(db, 'member-a')
    expect(entries.map((entry) => entry.write_name)).toEqual([
      'create_deck',
      'create_card',
      'edit_deck',
      'edit_card',
      'rate_card',
      'reset_deck_reviews',
      'delete_card',
      'delete_deck'
    ])
  })
})

describe('the card batch hook', () => {
  async function newCard() {
    const { id: deck_id } = await mounted.result.decks.createDeck({ title: 'Deck' })
    return { deck_id, after: null, before: null }
  }

  test('each call reaches its write', async () => {
    const { card_batches } = mountReady()
    const place = await newCard()

    const [first, second] = await card_batches.createCard([place, place])
    await card_batches.editCard([{ id: first.id, fields: { front_text: 'Front' } }])
    await card_batches.moveCard([{ ...place, id: first.id, after: second.id }])
    await card_batches.deleteCard([{ id: second.id }])

    const entries = await unsentEntries(db, 'member-a')
    expect(entries.map((entry) => entry.write_name)).toEqual([
      'create_deck',
      'create_card',
      'create_card',
      'edit_card',
      'move_card',
      'delete_card'
    ])
  })

  test('saves as the member signed in when the call is made', async () => {
    const { card_batches } = mountReady()
    memberState.id = 'member-b'
    const place = await newCard()

    await card_batches.createCard([place, place])

    const rows = await db.query('select member_id from cards')
    expect(rows).toEqual([{ member_id: 'member-b' }, { member_id: 'member-b' }])
  })

  test('no signed-in member rejects with NoMemberError and writes nothing, even for an empty list', async () => {
    const { card_batches } = mountReady()
    const place = await newCard()
    memberState.id = undefined

    await expect(card_batches.createCard([place])).rejects.toBeInstanceOf(NoMemberError)
    await expect(card_batches.createCard([])).rejects.toBeInstanceOf(NoMemberError)

    expect(await db.query('select id from cards')).toEqual([])
  })
})

describe('what a write hands back', () => {
  test('starting a session hands back its id and stores the row', async () => {
    const { sessions } = mountReady()

    const response = await sessions.startSession({})

    expect(Object.keys(response)).toEqual(['session_id'])
    const rows = await db.query('select id, member_id from study_sessions')
    expect(rows).toEqual([{ id: response.session_id, member_id: 'member-a' }])
  })

  test('a write that declares no response resolves to nothing', async () => {
    const { decks } = mountReady()

    const edit = decks.editDeck({ id: 'missing', fields: { title: 'Deck' } })

    await expect(edit).resolves.toBeUndefined()
  })

  test('closing a session and recording its round reach their writes', async () => {
    const { sessions } = mountReady()
    const { session_id } = await sessions.startSession({})

    await sessions.recordRound({ session_id, target: 10, score: 12, cleared: true })
    await sessions.closeSession({ session_id })

    const entries = await unsentEntries(db, 'member-a')
    expect(entries.map((entry) => entry.write_name)).toEqual([
      'start_session',
      'record_round',
      'close_session'
    ])
  })
})
