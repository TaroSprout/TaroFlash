import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { ref } from 'vue'
import { usePayoutFlow } from '@/views/study-session/session-payout/use-payout-flow'
import { mountComposable } from '@tests/helpers/mount-composable'

const { motion } = vi.hoisted(() => ({ motion: { prefers_reduced_motion: false } }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion }))

let app
let flow
let onFinished
let award_count

function mountFlow(count = 2) {
  award_count = ref(count)
  onFinished = vi.fn()
  app = mountComposable(() => {
    flow = usePayoutFlow({ award_count, onFinished })
  })
}

describe('usePayoutFlow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    motion.prefers_reduced_motion = false
  })

  afterEach(() => {
    app?.unmount()
    app = undefined
    vi.useRealTimers()
  })

  test('starts on the score stage, not dealt or cashing', () => {
    mountFlow()

    expect(flow.stage.value).toBe('score')
    expect(flow.is_dealt.value).toBe(false)
    expect(flow.is_cashing.value).toBe(false)
  })

  test('start holds on score for 600ms, then deals', () => {
    mountFlow()
    flow.start()

    vi.advanceTimersByTime(599)
    expect(flow.stage.value).toBe('score')

    vi.advanceTimersByTime(1)
    expect(flow.stage.value).toBe('deal')
    expect(flow.is_dealt.value).toBe(true)
  })

  test('deal settles into rest after 200ms per award plus 300ms', () => {
    mountFlow(2)
    flow.start()
    vi.advanceTimersByTime(600)

    vi.advanceTimersByTime(699)
    expect(flow.stage.value).toBe('deal')

    vi.advanceTimersByTime(1)
    expect(flow.stage.value).toBe('rest')
    expect(flow.is_dealt.value).toBe(true)
  })

  test('the deal duration follows the award count', () => {
    mountFlow(1)
    flow.start()
    vi.advanceTimersByTime(600)

    vi.advanceTimersByTime(499)
    expect(flow.stage.value).toBe('deal')

    vi.advanceTimersByTime(1)
    expect(flow.stage.value).toBe('rest')
  })

  test('zero awards jump straight to rest with no timers', () => {
    mountFlow(0)
    flow.start()

    expect(flow.stage.value).toBe('rest')
    expect(vi.getTimerCount()).toBe(0)
  })

  test('reduced motion jumps straight to rest', () => {
    motion.prefers_reduced_motion = true
    mountFlow(2)
    flow.start()

    expect(flow.stage.value).toBe('rest')
  })

  test('cashOut moves to cash and emits finish once after 400ms', () => {
    mountFlow()
    flow.start()
    vi.advanceTimersByTime(600 + 700)

    flow.cashOut()
    expect(flow.stage.value).toBe('cash')
    expect(flow.is_cashing.value).toBe(true)
    expect(flow.is_dealt.value).toBe(false)

    vi.advanceTimersByTime(399)
    expect(onFinished).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(onFinished).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(5000)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  test('a second cashOut while cashing does not emit finish again', () => {
    mountFlow()
    flow.start()
    vi.advanceTimersByTime(1300)

    flow.cashOut()
    vi.advanceTimersByTime(200)
    flow.cashOut()
    vi.advanceTimersByTime(5000)

    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  test('cashOut mid-deal cancels the pending settle so the stage stays cash', () => {
    mountFlow()
    flow.start()
    vi.advanceTimersByTime(600)
    expect(flow.stage.value).toBe('deal')

    flow.cashOut()
    vi.advanceTimersByTime(800)

    expect(flow.stage.value).toBe('cash')
  })

  test('cashOut under reduced motion emits finish immediately', () => {
    motion.prefers_reduced_motion = true
    mountFlow()
    flow.start()

    flow.cashOut()

    expect(flow.stage.value).toBe('cash')
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  test('disposing clears the pending stage timer', () => {
    mountFlow()
    flow.start()

    app.unmount()
    app = undefined
    vi.advanceTimersByTime(5000)

    expect(flow.stage.value).toBe('score')
  })

  test('disposing mid-cash clears the pending finish', () => {
    mountFlow()
    flow.start()
    vi.advanceTimersByTime(1300)
    flow.cashOut()

    app.unmount()
    app = undefined
    vi.advanceTimersByTime(5000)

    expect(onFinished).not.toHaveBeenCalled()
  })
})
