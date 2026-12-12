import { describe, test, expect, vi } from 'vite-plus/test'
import { usePayoutScoreRelay } from '@/views/study-session/composables/payout-score-relay'

function scoreHandle() {
  return { sweep: vi.fn(() => Promise.resolve()), cancel: vi.fn() }
}

describe('usePayoutScoreRelay', () => {
  test('sweeps and cancels the registered score', async () => {
    const relay = usePayoutScoreRelay()
    const score = scoreHandle()
    relay.registerPayoutScore(score)

    await relay.sweepPayoutScore()
    relay.cancelPayoutScore()

    expect(score.sweep).toHaveBeenCalledOnce()
    expect(score.cancel).toHaveBeenCalledOnce()
  })

  test('a sweep with no score shown lands at once', async () => {
    const relay = usePayoutScoreRelay()

    await expect(relay.sweepPayoutScore()).resolves.toBeUndefined()
    expect(() => relay.cancelPayoutScore()).not.toThrow()
  })

  test('drops the score once it unregisters', async () => {
    const relay = usePayoutScoreRelay()
    const score = scoreHandle()
    relay.registerPayoutScore(score)

    relay.unregisterPayoutScore(score)
    await relay.sweepPayoutScore()

    expect(score.sweep).not.toHaveBeenCalled()
  })

  test('keeps a newer score when an older one unregisters late', async () => {
    const relay = usePayoutScoreRelay()
    const older = scoreHandle()
    const newer = scoreHandle()
    relay.registerPayoutScore(older)
    relay.registerPayoutScore(newer)

    relay.unregisterPayoutScore(older)
    await relay.sweepPayoutScore()

    expect(newer.sweep).toHaveBeenCalledOnce()
  })
})
