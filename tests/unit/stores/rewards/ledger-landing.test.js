import { describe, expect, test, vi } from 'vite-plus/test'
import { EMPTY_SNAPSHOT, predict } from '@/stores/rewards/ledger'
import { E1, ev, passedRow, rated } from '../../shared/rewards/fixtures.js'

const mocks = vi.hoisted(() => ({ applyBatch: vi.fn() }))

vi.mock('@shared/rewards', async (importOriginal) => ({
  ...(await importOriginal()),
  applyBatch: mocks.applyBatch
}))

describe('predict landing several payouts from one report', () => {
  test('steps before by each earlier payout amount, carrying across a paperclip', () => {
    const event = ev(rated(E1, 'c1'))
    mocks.applyBatch.mockReturnValue({
      newPayouts: [
        { ...passedRow(E1, 'c1'), amount: 200 },
        { ...passedRow(E1, 'c2'), amount: 300 },
        { ...passedRow(E1, 'c3'), amount: 1000 }
      ],
      duplicates: [],
      bucketsByEvent: { [E1]: [] }
    })

    const payouts = predict(EMPTY_SNAPSHOT, event, { balance: 4, remainder: 600 })

    expect(payouts.map(({ before }) => before)).toEqual([4600, 4800, 5100])
  })
})
