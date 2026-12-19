import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const { pullChangesMock } = vi.hoisted(() => ({ pullChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ pullChanges: pullChangesMock, sendChanges: vi.fn() }))
vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  return { useMemberStore: () => reactive({ id: 'member-a' }) }
})

import { upgradeDatabase } from '@/platform/database/upgrade'
import { deviceDatabasePlugin } from '@/composables/device-database'
import { changeUpgrades, createChanges, createWriteRegistry, newChangeId } from '@/sync'
import { deviceWrites } from '@/data'
import { cardWrites, newCardChange, useDeckCards } from '@/data/cards'
import { deckWrites } from '@/data/decks'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

const MEMBER = 'member-a'
const { edit, delete: remove, editChange, deleteChange } = cardWrites

let db
let changes
let mounted

function mount(deck_id) {
  const boot = () => Promise.resolve({ status: 'ready', db, changes })
  const plugin = deviceDatabasePlugin({ boot })
  mounted = withSetup(() => useDeckCards(deck_id), { plugins: [plugin] })
  return mounted.result
}

async function addDeck() {
  const made = await deckWrites.createChange(db, MEMBER, {})
  await changes.run(deckWrites.create, made)
  return made.args.id
}

async function addCard(deck_id, place = {}) {
  const card = { deck_id, after: null, before: null, ...place }
  const made = await newCardChange(db, MEMBER, card)
  await changes.run(cardWrites.create, made)
  return made.args.id
}

function ids(list) {
  return list.map((card) => card.id)
}

beforeEach(async () => {
  pullChangesMock.mockReset()
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  changes = createChanges(db)
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await db.close()
})

describe('useDeckCards', () => {
  test('lists that deck cards in card order, with a card placed between two landing between them', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const first = await addCard(deck_id)
    const last = await addCard(deck_id)
    await addCard(other_deck)
    const middle = await addCard(deck_id, { after: first, before: last })

    const { data } = mount(deck_id)
    await flushPromises()

    expect(ids(data.value)).toEqual([first, middle, last])
  })

  test('follows a create, an edit and a delete without remounting', async () => {
    const deck_id = await addDeck()
    const kept = await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    const added = await addCard(deck_id, { before: kept })
    await flushPromises()
    expect(ids(data.value)).toEqual([added, kept])

    await changes.run(edit, editChange(MEMBER, kept, { front_text: 'Edited' }))
    await flushPromises()
    expect(data.value[1]).toMatchObject({ id: kept, front_text: 'Edited' })

    await changes.run(remove, deleteChange(MEMBER, added))
    await flushPromises()
    expect(ids(data.value)).toEqual([kept])
  })

  test('deleting the deck empties it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    await changes.run(deckWrites.delete, deckWrites.deleteChange(MEMBER, deck_id))
    await flushPromises()

    expect(data.value).toEqual([])
  })

  test('picks up a card pulled from the server', async () => {
    const deck_id = await addDeck()
    const { data } = mount(deck_id)
    await flushPromises()
    const made = await newCardChange(db, MEMBER, { deck_id, after: null, before: null })
    const entry = {
      seq: 1,
      change_id: newChangeId(),
      write_name: 'create_card',
      format: 1,
      args: made.args,
      recorded_at: '2026-12-19T00:00:00Z'
    }
    pullChangesMock.mockResolvedValueOnce({ entries: [entry], has_more: false })
    const registry = createWriteRegistry()
    registry.register(deviceWrites)

    await changes.pull(MEMBER, registry, () => true)
    await flushPromises()

    expect(ids(data.value)).toEqual([made.args.id])
  })

  test('editing the deck does not re-run it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()
    const before = data.value
    const reads = vi.spyOn(db, 'values')

    await changes.run(deckWrites.edit, deckWrites.editChange(MEMBER, deck_id, { title: 'New' }))
    await flushPromises()

    const card_reads = reads.mock.calls.filter(([sql]) => sql.includes('from "cards"'))
    expect(card_reads).toEqual([])
    expect(data.value).toBe(before)
  })
})
