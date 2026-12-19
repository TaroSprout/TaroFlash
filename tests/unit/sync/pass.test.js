import { describe, test, expect, vi } from 'vite-plus/test'
import { syncPass } from '@/sync'

const CAUGHT_UP = { status: 'caught_up', tables: ['notes'] }

function steps(...batches) {
  const order = []
  const send = vi.fn(async () => {
    order.push('send')
    return batches.shift() ?? 'empty'
  })
  const pull = vi.fn(async () => {
    order.push('pull')
    return CAUGHT_UP
  })
  return { send, pull, order }
}

describe('syncPass', () => {
  test('sends every full batch, then pulls once', async () => {
    const { send, pull, order } = steps('more', 'more', 'drained')

    const outcome = await syncPass(send, pull)('member-a', () => true)

    expect(order).toEqual(['send', 'send', 'send', 'pull'])
    expect(pull).toHaveBeenCalledWith('member-a', expect.any(Function))
    expect(outcome).toBe(CAUGHT_UP)
  })

  test('a member change after sending skips the pull', async () => {
    const { send, pull } = steps('drained')
    let current = true
    send.mockImplementationOnce(async () => {
      current = false
      return 'drained'
    })

    const outcome = await syncPass(send, pull)('member-a', () => current)

    expect(pull).not.toHaveBeenCalled()
    expect(outcome).toEqual({ status: 'member_changed', tables: [] })
  })

  test('a member change between batches stops sending', async () => {
    const { send, pull } = steps()
    let current = true
    send.mockImplementationOnce(async () => {
      current = false
      return 'more'
    })

    await syncPass(send, pull)('member-a', () => current)

    expect(send).toHaveBeenCalledOnce()
    expect(pull).not.toHaveBeenCalled()
  })

  test('a failed send throws and skips the pull', async () => {
    const { send, pull } = steps()
    const failure = new Error('network')
    send.mockRejectedValueOnce(failure)

    await expect(syncPass(send, pull)('member-a', () => true)).rejects.toBe(failure)

    expect(pull).not.toHaveBeenCalled()
  })

  test("the pull's outcome is the pass's outcome", async () => {
    const { send, pull } = steps()
    const halted = { status: 'needs_update', tables: ['notes'] }
    pull.mockResolvedValueOnce(halted)

    const outcome = await syncPass(send, pull)('member-a', () => true)

    expect(outcome).toBe(halted)
  })
})
