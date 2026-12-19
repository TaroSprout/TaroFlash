import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  return { useMemberStore: () => reactive({ id: 'member-a' }) }
})

import { deviceDatabasePlugin } from '@/composables/device-database'
import { deviceWrites } from '@/data/device-writes'
import { useDeckCards } from '@/data/cards'
import { loggedEntry, openDeviceEngine } from '@tests/helpers/device-engine.js'

const MEMBER = 'member-a'

let db
let engine
let mounted

function mount(deck_id) {
  const boot = () => Promise.resolve({ status: 'ready', engine })
  const plugin = deviceDatabasePlugin({ writes: deviceWrites, boot })
  mounted = withSetup(() => useDeckCards(deck_id), { plugins: [plugin] })
  return mounted.result
}

async function loggedId(result) {
  const entry = await loggedEntry(engine, MEMBER, result.change_id)
  return entry.args.id
}

async function addDeck() {
  const result = await engine.writes.createDeck(MEMBER, {})
  return loggedId(result)
}

async function addCard(deck_id, place = {}) {
  const card = { deck_id, after: null, before: null, ...place }
  const result = await engine.writes.createCard(MEMBER, card)
  return loggedId(result)
}

function ids(list) {
  return list.map((card) => card.id)
}

beforeEach(async () => {
  ;({ db, engine } = await openDeviceEngine())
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

    await engine.writes.editCard(MEMBER, { id: kept, fields: { front_text: 'Edited' } })
    await flushPromises()
    expect(data.value[1]).toMatchObject({ id: kept, front_text: 'Edited' })

    await engine.writes.deleteCard(MEMBER, { id: added })
    await flushPromises()
    expect(ids(data.value)).toEqual([kept])
  })

  test('deleting the deck empties it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    await engine.writes.deleteDeck(MEMBER, { id: deck_id })
    await flushPromises()

    expect(data.value).toEqual([])
  })

  test('picks up a card pulled from the server', async () => {
    const deck_id = await addDeck()
    const { data } = mount(deck_id)
    await flushPromises()
    const args = {
      id: '0193b3a0-0000-7000-8000-0000000000a1',
      created_at: '2026-12-19T00:00:00.000Z',
      fields: { deck_id, rank: 'a0' }
    }
    const entry = {
      seq: 1,
      change_id: crypto.randomUUID(),
      write_name: 'create_card',
      format: 1,
      args,
      recorded_at: '2026-12-19T00:00:00Z'
    }

    await engine.sync.applyPulledPage(MEMBER, [entry])
    await flushPromises()

    expect(ids(data.value)).toEqual([args.id])
  })

  test('editing the deck does not re-run it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()
    const before = data.value
    const reads = vi.spyOn(db, 'values')

    await engine.writes.editDeck(MEMBER, { id: deck_id, fields: { title: 'New' } })
    await flushPromises()

    const card_reads = reads.mock.calls.filter(([sql]) => sql.includes('from "cards"'))
    expect(card_reads).toEqual([])
    expect(data.value).toBe(before)
  })
})
