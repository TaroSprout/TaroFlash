import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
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

function mountFlow() {
  hooks = {
    cash: vi.fn(() => Promise.resolve()),
    cancel: vi.fn(),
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

  test('starts out not cashing', () => {
    mountFlow()

    expect(flow.is_cashing.value).toBe(false)
  })

  describe('cashOut', () => {
    test('cancels the entrance, plays the cash motion, then finishes once', async () => {
      mountFlow()
      const cashing = deferred()
      hooks.cash.mockReturnValue(cashing.promise)

      const out = flow.cashOut()

      expect(hooks.cancel).toHaveBeenCalledTimes(1)
      expect(flow.is_cashing.value).toBe(true)
      expect(hooks.cash).toHaveBeenCalledTimes(1)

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

      expect(flow.is_cashing.value).toBe(true)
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
