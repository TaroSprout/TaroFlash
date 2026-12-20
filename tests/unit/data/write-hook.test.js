import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})

import { deviceDatabasePlugin } from '@/composables/device-database'
import { DeviceDatabaseUnavailableError } from '@/composables/device-engine'
import { deviceTables } from '@/data/device-tables'
import { deviceWrites } from '@/data/device-writes'
import { NoMemberError, useCardWrites, useDeckWrites, useReviewWrites } from '@/composables/data'
import { memberState } from '@/stores/member'
import { readUnsent } from '@/sync/unsent'
import { loggedEntry, openDeviceEngine } from '@tests/helpers/device-engine.js'
import { idleSync } from '@tests/helpers/fake-sync.js'

let db
let engine
let device
let mounted

function mountWith(boot) {
  const plugin = deviceDatabasePlugin({
    writes: deviceWrites,
    tables: deviceTables,
    sync: idleSync,
    boot
  })
  const hooks = () => ({
    decks: useDeckWrites(),
    cards: useCardWrites(),
    reviews: useReviewWrites()
  })
  mounted = withSetup(hooks, { plugins: [plugin] })
  return mounted.result
}

function mountReady() {
  return mountWith(() => Promise.resolve({ status: 'ready', engine }))
}

async function deckOwners() {
  const rows = await db.query('select title, member_id from decks order by rank, member_id')
  return rows.map((row) => [row.title, row.member_id])
}

beforeEach(async () => {
  memberState.id = 'member-a'
  device = await openDeviceEngine()
  ;({ db, engine } = device)
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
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
  test.each(['busy', 'newer', 'failed'])(
    'a %s boot rejects with DeviceDatabaseUnavailableError carrying the status',
    async (status) => {
      const { decks } = mountWith(() => Promise.resolve({ status, error: new Error(status) }))

      const write = decks.createDeck({ title: 'Lost' })

      await expect(write).rejects.toBeInstanceOf(DeviceDatabaseUnavailableError)
      await expect(write).rejects.toMatchObject({ status })
    }
  )

  test('a write made while the database opens waits for it', async () => {
    let open
    const opening = new Promise((resolve) => (open = resolve))
    const { decks } = mountWith(() => opening)

    const write = decks.createDeck({ title: 'Early' })
    open({ status: 'ready', engine })

    await expect(write).resolves.toMatchObject({ logged: true })
    expect(await deckOwners()).toEqual([['Early', 'member-a']])
  })
})

describe('the kind write hooks', () => {
  test('deck, card and review calls each reach their write', async () => {
    const { decks, cards, reviews } = mountReady()
    const deck = await decks.createDeck({ title: 'Deck' })
    const { args: deck_args } = await loggedEntry(device, 'member-a', deck.change_id)
    const card = await cards.createCard({ deck_id: deck_args.id, after: null, before: null })
    const { args: card_args } = await loggedEntry(device, 'member-a', card.change_id)
    const due = new Date('2026-12-20T00:00:00.000Z')

    await decks.editDeck(deck_args.id, { title: 'Renamed' })
    await cards.editCard(card_args.id, { front_text: 'Front' })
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
    await reviews.resetDeckReviews(deck_args.id)
    await cards.deleteCard(card_args.id)
    await decks.deleteDeck(deck_args.id)

    const entries = await readUnsent(db, 'member-a')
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
