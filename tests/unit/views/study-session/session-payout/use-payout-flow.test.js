import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { ref } from 'vue'
import { usePayoutFlow } from '@/views/study-session/session-payout/use-payout-flow'
import { mountComposable } from '@tests/helpers/mount-composable'

const { motion } = vi.hoisted(() => ({ motion: { prefers_reduced_motion: false } }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion }))

let app
let flow
let hooks

function deferred() {
  let resolve
  const promise = new Promise((r) => {
    resolve = r
  })
  return { promise, resolve }
}

function mountFlow(count = 2) {
  hooks = {
    award_count: ref(count),
    deal: vi.fn(() => Promise.resolve()),
    cash: vi.fn(() => Promise.resolve()),
    cancel: vi.fn(),
    onDealt: vi.fn(),
    onFinished: vi.fn()
  }
  app = mountComposable(() => {
    flow = usePayoutFlow(hooks)
  })
}

describe('usePayoutFlow', () => {
  beforeEach(() => {
    motion.prefers_reduced_motion = false
  })

  afterEach(() => {
    app?.unmount()
    app = undefined
  })

  describe('entry stage', () => {
    test('enters on deal when there are awards and motion is allowed', () => {
      mountFlow(2)

      expect(flow.stage.value).toBe('deal')
      expect(flow.is_dealt.value).toBe(false)
    })

    test('enters on rest when there are zero awards', () => {
      mountFlow(0)

      expect(flow.stage.value).toBe('rest')
      expect(flow.is_dealt.value).toBe(true)
    })

    test('enters on rest under reduced motion', () => {
      motion.prefers_reduced_motion = true
      mountFlow(2)

      expect(flow.stage.value).toBe('rest')
    })
  })

  describe('start', () => {
    test('deals, then settles into rest once the deal resolves', async () => {
      mountFlow()
      const dealing = deferred()
      hooks.deal.mockReturnValue(dealing.promise)

      const started = flow.start()
      expect(hooks.deal).toHaveBeenCalledTimes(1)
      expect(flow.stage.value).toBe('deal')
      expect(hooks.onDealt).not.toHaveBeenCalled()

      dealing.resolve()
      await started

      expect(flow.stage.value).toBe('rest')
      expect(flow.is_dealt.value).toBe(true)
      expect(hooks.onDealt).toHaveBeenCalledTimes(1)
    })

    test('does not deal when it entered on rest', async () => {
      mountFlow(0)

      await flow.start()

      expect(hooks.deal).not.toHaveBeenCalled()
      expect(hooks.onDealt).not.toHaveBeenCalled()
      expect(flow.stage.value).toBe('rest')
    })

    test('does not deal under reduced motion', async () => {
      motion.prefers_reduced_motion = true
      mountFlow()

      await flow.start()

      expect(hooks.deal).not.toHaveBeenCalled()
    })

    test('a deal that resolves after cash out leaves the stage on cash', async () => {
      mountFlow()
      const dealing = deferred()
      hooks.deal.mockReturnValue(dealing.promise)

      const started = flow.start()
      const cashing = flow.cashOut()
      dealing.resolve()
      await started
      await cashing

      expect(flow.stage.value).toBe('cash')
      expect(hooks.onDealt).not.toHaveBeenCalled()
    })
  })

  describe('cashOut', () => {
    test('cancels the deal, moves to cash, runs the cash motion, then finishes once', async () => {
      mountFlow()
      await flow.start()

      const cashing = flow.cashOut()
      expect(hooks.cancel).toHaveBeenCalledTimes(1)
      expect(flow.stage.value).toBe('cash')
      expect(flow.is_dealt.value).toBe(true)
      expect(hooks.onFinished).not.toHaveBeenCalled()

      await cashing

      expect(hooks.cash).toHaveBeenCalledTimes(1)
      expect(hooks.onFinished).toHaveBeenCalledTimes(1)
    })

    test('waits for the cash motion before finishing', async () => {
      mountFlow()
      const cashing = deferred()
      hooks.cash.mockReturnValue(cashing.promise)

      const out = flow.cashOut()
      await Promise.resolve()
      expect(hooks.onFinished).not.toHaveBeenCalled()

      cashing.resolve()
      await out

      expect(hooks.onFinished).toHaveBeenCalledTimes(1)
    })

    test('a second cashOut while cashing is ignored', async () => {
      mountFlow()

      const first = flow.cashOut()
      await flow.cashOut()
      await first

      expect(hooks.cash).toHaveBeenCalledTimes(1)
      expect(hooks.onFinished).toHaveBeenCalledTimes(1)
    })

    test('under reduced motion it finishes without running the cash motion', async () => {
      motion.prefers_reduced_motion = true
      mountFlow()

      await flow.cashOut()

      expect(flow.stage.value).toBe('cash')
      expect(hooks.cash).not.toHaveBeenCalled()
      expect(hooks.onFinished).toHaveBeenCalledTimes(1)
    })
  })

  test('disposing the scope cancels any running motion', () => {
    mountFlow()

    app.unmount()
    app = undefined

    expect(hooks.cancel).toHaveBeenCalledTimes(1)
  })
})
