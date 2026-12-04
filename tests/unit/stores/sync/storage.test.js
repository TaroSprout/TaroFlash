import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { awardOp, buyOp, parseOp, spendOp } from '@/stores/ledger/ops'
import { createOutbox, onOutboxChange } from '@/stores/sync/storage'

const {
  add: addToOutbox,
  read: readOutbox,
  remove: removeFromOutbox,
  owns
} = createOutbox('ledger', parseOp)

const award = awardOp({ key: 'study.session_score', occasion: 'session:s1', amount: 5 })
const buy = buyOp({ key: 'reprieve', occasion: 'u1', cost: 4 })
const spend = spendOp({ key: 'new_card', occasion: 'session:s1:spend' })

function keyOf(member_id, op) {
  return `ledger-outbox:${member_id}:${op.id}`
}

function storeEntry(member_id, op, value) {
  localStorage.setItem(keyOf(member_id, op), JSON.stringify(value))
}

function store(member_id, ops) {
  ops.forEach((op, seq) => storeEntry(member_id, op, { version: 1, seq, op }))
}

function storedKeys() {
  return Object.keys(localStorage).sort()
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('readOutbox', () => {
  test('is empty when nothing is stored', () => {
    expect(readOutbox('m1')).toEqual([])
  })

  test('reads the ops stored for the member, in the order they were stored', () => {
    store('m1', [spend, award, buy])
    store('m10', [buy])

    expect(readOutbox('m1')).toEqual([spend, award, buy])
    expect(readOutbox('m2')).toEqual([])
  })

  test('drops malformed entries and keeps the rest', () => {
    store('m1', [award, spend])
    localStorage.setItem(
      'ledger-outbox:m1:gift',
      JSON.stringify({ version: 1, seq: 5, op: { kind: 'gift' } })
    )
    localStorage.setItem('ledger-outbox:m1:junk', '{')

    expect(readOutbox('m1')).toEqual([award, spend])
  })

  test.each([
    ['another version', { version: 2, seq: 0, op: award }],
    ['no sequence', { version: 1, op: award }],
    ['a bare op', award]
  ])('ignores an entry with %s', (_, value) => {
    storeEntry('m1', award, value)

    expect(readOutbox('m1')).toEqual([])
  })

  test('is empty when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(readOutbox('m1')).toEqual([])
  })
})

describe('addToOutbox', () => {
  test('stores each op under its own key, in enqueue order', () => {
    addToOutbox('m1', award)
    addToOutbox('m1', buy)

    expect(storedKeys()).toEqual([keyOf('m1', award), keyOf('m1', buy)].sort())
    expect(readOutbox('m1')).toEqual([award, buy])
  })

  test('skips an op whose id is already stored', () => {
    addToOutbox('m1', award)
    addToOutbox('m1', { ...award, amount: 9 })

    expect(readOutbox('m1')).toEqual([award])
  })

  test('writes only its own key, so it never rewrites an op another tab stored', () => {
    store('m1', [award])
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem')

    addToOutbox('m1', buy)

    expect(setItem.mock.calls.map(([key]) => key)).toEqual([keyOf('m1', buy)])
    expect(removeItem).not.toHaveBeenCalled()
  })

  test('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => addToOutbox('m1', award)).not.toThrow()
  })
})

describe('removeFromOutbox', () => {
  test('removes only the given ids', () => {
    store('m1', [award, buy, spend])

    removeFromOutbox('m1', new Set([award.id, spend.id]))

    expect(storedKeys()).toEqual([keyOf('m1', buy)])
  })

  test('removes only its own keys, so it never drops an op another tab added meanwhile', () => {
    store('m1', [award, buy])
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem')

    removeFromOutbox('m1', new Set([award.id]))

    expect(removeItem.mock.calls.map(([key]) => key)).toEqual([keyOf('m1', award)])
    expect(setItem).not.toHaveBeenCalled()
  })

  test('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => removeFromOutbox('m1', new Set([award.id]))).not.toThrow()
  })
})

describe('onOutboxChange', () => {
  test('passes each changed key through, null for a cleared storage', () => {
    const handler = vi.fn()
    const stop = onOutboxChange(handler)

    window.dispatchEvent(new StorageEvent('storage', { key: keyOf('m1', award) }))
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(handler.mock.calls).toEqual([[keyOf('m1', award)], [null]])

    stop()
    window.dispatchEvent(new StorageEvent('storage', { key: keyOf('m1', award) }))
    expect(handler).toHaveBeenCalledTimes(2)
  })
})

describe('namespaces', () => {
  test('reads an entry written before the sync engine, under the same key', () => {
    localStorage.setItem(
      'ledger-outbox:m1:legacy',
      JSON.stringify({ version: 1, seq: 1, op: award })
    )

    expect(readOutbox('m1')).toEqual([award])
  })

  test('never reads or claims another namespace', () => {
    const other = createOutbox('reviews', (op) => op)
    other.add('m1', { id: 'r1' })
    addToOutbox('m1', award)

    expect(readOutbox('m1')).toEqual([award])
    expect(other.read('m1')).toEqual([{ id: 'r1' }])
    expect(owns('reviews-outbox:m1:r1')).toBe(false)
    expect(other.owns(keyOf('m1', award))).toBe(false)
  })
})
