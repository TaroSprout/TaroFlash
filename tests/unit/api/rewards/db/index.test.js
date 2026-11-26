import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  single: vi.fn(),
  invoke: vi.fn()
}))

vi.mock('@/supabase-client', () => ({
  supabase: {
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke }
  }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import {
  confirmRewardEvents,
  fetchRewardBucket,
  fetchRewardState,
  fetchSessionEarnings
} from '@/api/rewards/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
  mocks.single.mockReset()
  mocks.invoke.mockReset()
  mocks.rpc.mockReturnValue({ single: mocks.single })
})

describe('fetchSessionEarnings', () => {
  test('forwards the session id to the get_session_earnings RPC as p_session_id', async () => {
    mocks.single.mockResolvedValueOnce({ data: { base: 2, bonus: 1, balance: 10 }, error: null })

    await fetchSessionEarnings('session-1')

    expect(mocks.rpc).toHaveBeenCalledWith('get_session_earnings', { p_session_id: 'session-1' })
  })

  test('resolves with the row the RPC returns', async () => {
    mocks.single.mockResolvedValueOnce({ data: { base: 2, bonus: 1, balance: 10 }, error: null })

    await expect(fetchSessionEarnings('session-1')).resolves.toEqual({
      base: 2,
      bonus: 1,
      balance: 10
    })
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.single.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })

    await expect(fetchSessionEarnings('session-1')).rejects.toThrow('boom')
    expect(logger.error).toHaveBeenCalledWith('boom')
  })
})

describe('fetchRewardState', () => {
  test('resolves with the confirmed state row', async () => {
    mocks.single.mockResolvedValueOnce({ data: { balance: 3, remainder: 40 }, error: null })

    await expect(fetchRewardState()).resolves.toEqual({ balance: 3, remainder: 40 })
    expect(mocks.rpc).toHaveBeenCalledWith('get_reward_state')
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.single.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(fetchRewardState()).rejects.toThrow('down')
    expect(logger.error).toHaveBeenCalledWith('down')
  })
})

describe('fetchRewardBucket', () => {
  beforeEach(() => {
    mocks.rpc.mockReset()
  })

  test('asks for the bucket and resolves with its rows', async () => {
    const rows = { events: [], payouts: [] }
    mocks.rpc.mockResolvedValueOnce({ data: rows, error: null })

    await expect(fetchRewardBucket('session:s1')).resolves.toEqual(rows)
    expect(mocks.rpc).toHaveBeenCalledWith('get_reward_bucket', { p_bucket: 'session:s1' })
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(fetchRewardBucket('session:s1')).rejects.toThrow('down')
    expect(logger.error).toHaveBeenCalledWith('down')
  })

  test('rejects a malformed response, naming the bucket', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { events: 'x' }, error: null })

    await expect(fetchRewardBucket('session:s1')).rejects.toThrow('session:s1')
  })
})

describe('confirmRewardEvents', () => {
  test('posts the events to the confirm function and resolves with its response', async () => {
    const response = {
      state: { balance: 1, remainder: 0 },
      events: { e1: { outcome: 'recorded', payouts: [] } }
    }
    mocks.invoke.mockResolvedValueOnce({ data: response, error: null })

    await expect(confirmRewardEvents([{ id: 'e1' }])).resolves.toEqual(response)
    expect(mocks.invoke).toHaveBeenCalledWith('confirm-reward-events', {
      body: { events: [{ id: 'e1' }] }
    })
  })

  test('logs and rethrows the function error', async () => {
    const error = new Error('refused')
    mocks.invoke.mockResolvedValueOnce({ data: null, error })

    await expect(confirmRewardEvents([])).rejects.toBe(error)
    expect(logger.error).toHaveBeenCalledWith('confirm-reward-events failed: refused')
  })

  test('throws malformed_response and logs when the function returns no data', async () => {
    mocks.invoke.mockResolvedValueOnce({ data: null, error: null })

    await expect(confirmRewardEvents([])).rejects.toThrow('malformed_response')
    expect(logger.error).toHaveBeenCalledWith('confirm-reward-events returned a malformed response')
  })

  test('throws malformed_response and logs when the reply omits a sent id', async () => {
    mocks.invoke.mockResolvedValueOnce({
      data: { state: { balance: 1, remainder: 0 }, events: {} },
      error: null
    })

    await expect(confirmRewardEvents([{ id: 'e1' }])).rejects.toThrow('malformed_response')
    expect(logger.error).toHaveBeenCalledOnce()
    expect(logger.error).toHaveBeenCalledWith('confirm-reward-events returned a malformed response')
  })
})
