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
    fill: vi.fn(() => Promise.resolve()),
    morph: vi.fn(() => Promise.resolve()),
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
    test.each([2, 0])('enters on score with %i awards when motion is allowed', (count) => {
      mountFlow(count)

      expect(flow.stage.value).toBe('score')
      expect(flow.is_dealt.value).toBe(false)
    })

    test('enters on rest under reduced motion', () => {
      motion.prefers_reduced_motion = true
      mountFlow(2)

      expect(flow.stage.value).toBe('rest')
      expect(flow.is_dealt.value).toBe(true)
    })
  })

  describe('start', () => {
    test('fills the score before morphing or dealing anything', async () => {
      mountFlow()
      const filling = deferred()
      hooks.fill.mockReturnValue(filling.promise)

      const started = flow.start()

      expect(hooks.fill).toHaveBeenCalledTimes(1)
      expect(flow.stage.value).toBe('score')
      expect(hooks.morph).not.toHaveBeenCalled()
      expect(hooks.deal).not.toHaveBeenCalled()

      filling.resolve()
      await started

      expect(hooks.deal).toHaveBeenCalledTimes(1)
    })

    test('starts the morph and the deal together once the fill resolves', async () => {
      mountFlow()
      const morphing = deferred()
      const dealing = deferred()
      hooks.morph.mockReturnValue(morphing.promise)
      hooks.deal.mockReturnValue(dealing.promise)

      const started = flow.start()
      await vi.waitFor(() => expect(hooks.deal).toHaveBeenCalledTimes(1))

      expect(hooks.morph).toHaveBeenCalledTimes(1)
      expect(flow.stage.value).toBe('deal')
      expect(hooks.onDealt).not.toHaveBeenCalled()

      dealing.resolve()
      await started

      expect(flow.stage.value).toBe('rest')
      expect(flow.is_dealt.value).toBe(true)
      expect(hooks.onDealt).toHaveBeenCalledTimes(1)
    })

    test('with zero awards it morphs into rest without dealing, then settles once the morph lands', async () => {
      mountFlow(0)
      const morphing = deferred()
      hooks.morph.mockReturnValue(morphing.promise)

      const started = flow.start()
      await vi.waitFor(() => expect(hooks.morph).toHaveBeenCalledTimes(1))

      expect(flow.stage.value).toBe('rest')
      expect(hooks.onDealt).not.toHaveBeenCalled()

      morphing.resolve()
      await started

      expect(hooks.deal).not.toHaveBeenCalled()
      expect(hooks.onDealt).toHaveBeenCalledTimes(1)
    })

    test('does nothing under reduced motion', async () => {
      motion.prefers_reduced_motion = true
      mountFlow()

      await flow.start()

      expect(hooks.fill).not.toHaveBeenCalled()
      expect(hooks.morph).not.toHaveBeenCalled()
      expect(hooks.deal).not.toHaveBeenCalled()
      expect(hooks.onDealt).not.toHaveBeenCalled()
    })

    test('a fill that resolves after cash out neither morphs nor deals', async () => {
      mountFlow()
      const filling = deferred()
      hooks.fill.mockReturnValue(filling.promise)

      const started = flow.start()
      const cashing = flow.cashOut()
      filling.resolve()
      await started
      await cashing

      expect(flow.stage.value).toBe('cash')
      expect(hooks.morph).not.toHaveBeenCalled()
      expect(hooks.deal).not.toHaveBeenCalled()
    })

    test('a deal that resolves after cash out leaves the stage on cash', async () => {
      mountFlow()
      const dealing = deferred()
      hooks.deal.mockReturnValue(dealing.promise)

      const started = flow.start()
      await vi.waitFor(() => expect(hooks.deal).toHaveBeenCalledTimes(1))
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
