import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { usePayoutFlow } from '@/views/study-session/session-payout/use-payout-flow'
import { mountComposable } from '@tests/helpers/mount-composable'

let app
let flow
let hooks

function mountFlow() {
  hooks = {
    cancel: vi.fn(),
    onFinished: vi.fn()
  }
  app = mountComposable(() => {
    flow = usePayoutFlow(hooks)
  })
}

describe('usePayoutFlow', () => {
  afterEach(() => {
    app?.unmount()
    app = undefined
  })

  test('starts out not cashing', () => {
    mountFlow()

    expect(flow.is_cashing.value).toBe(false)
  })

  describe('cashOut', () => {
    test('cancels the entrance and finishes at once', () => {
      mountFlow()

      flow.cashOut()

      expect(hooks.cancel).toHaveBeenCalledTimes(1)
      expect(flow.is_cashing.value).toBe(true)
      expect(hooks.onFinished).toHaveBeenCalledTimes(1)
    })

    test('a second cashOut while cashing is ignored', () => {
      mountFlow()

      flow.cashOut()
      flow.cashOut()

      expect(hooks.cancel).toHaveBeenCalledTimes(1)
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
