import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { awardOp, buyOp, spendOp } from '@/stores/ledger/ops'
import { addToOutbox, onOutboxChange, readOutbox, removeFromOutbox } from '@/stores/ledger/storage'

const award = awardOp({ key: 'study.session_score', occasion: 'session:s1', amount: 5 })
const buy = buyOp({ key: 'reprieve', occasion: 'u1', cost: 4 })
const spend = spendOp({ key: 'new_card', occasion: 'session:s1:spend' })

function stored(member_id) {
  return JSON.parse(localStorage.getItem(`ledger-outbox:${member_id}`))
}

function store(member_id, value) {
  localStorage.setItem(`ledger-outbox:${member_id}`, JSON.stringify(value))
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

  test('reads the ops stored for the member', () => {
    store('m1', { version: 1, ops: [award, buy] })

    expect(readOutbox('m1')).toEqual([award, buy])
    expect(readOutbox('m2')).toEqual([])
  })

  test('drops malformed ops and keeps the rest', () => {
    store('m1', { version: 1, ops: [award, { kind: 'gift' }, 'junk', spend] })

    expect(readOutbox('m1')).toEqual([award, spend])
  })

  test.each([
    ['another version', { version: 2, ops: [award] }],
    ['no ops list', { version: 1, ops: 'award' }],
    ['a bare list', [award]]
  ])('ignores an outbox with %s', (_, value) => {
    store('m1', value)

    expect(readOutbox('m1')).toEqual([])
  })

  test('ignores unparseable json', () => {
    localStorage.setItem('ledger-outbox:m1', '{')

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
  test('appends the op under a versioned envelope', () => {
    addToOutbox('m1', award)
    addToOutbox('m1', buy)

    expect(stored('m1')).toEqual({ version: 1, ops: [award, buy] })
  })

  test('skips an op whose id is already stored', () => {
    addToOutbox('m1', award)
    addToOutbox('m1', { ...award })

    expect(stored('m1').ops).toEqual([award])
  })

  test('merges with what another tab stored instead of overwriting it', () => {
    addToOutbox('m1', award)
    store('m1', { version: 1, ops: [award, spend] })

    addToOutbox('m1', buy)

    expect(stored('m1').ops).toEqual([award, spend, buy])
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
    store('m1', { version: 1, ops: [award, buy, spend] })

    removeFromOutbox('m1', new Set([award.id, spend.id]))

    expect(stored('m1').ops).toEqual([buy])
  })

  test('clears the key once the outbox is empty', () => {
    store('m1', { version: 1, ops: [award] })

    removeFromOutbox('m1', new Set([award.id]))

    expect(localStorage.getItem('ledger-outbox:m1')).toBeNull()
  })

  test('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => removeFromOutbox('m1', new Set([award.id]))).not.toThrow()
  })
})

describe('onOutboxChange', () => {
  test('fires for an outbox key or a cleared storage, not for other keys', () => {
    const handler = vi.fn()
    const stop = onOutboxChange(handler)

    window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))
    expect(handler).not.toHaveBeenCalled()

    window.dispatchEvent(new StorageEvent('storage', { key: 'ledger-outbox:m1' }))
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(handler).toHaveBeenCalledTimes(2)

    stop()
    window.dispatchEvent(new StorageEvent('storage', { key: 'ledger-outbox:m1' }))
    expect(handler).toHaveBeenCalledTimes(2)
  })
})
