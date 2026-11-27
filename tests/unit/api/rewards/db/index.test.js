import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  single: vi.fn()
}))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { awardPaperclips, fetchPaperclipBalance, fetchSessionEarnings } from '@/api/rewards/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
  mocks.single.mockReset()
  mocks.rpc.mockReturnValue({ single: mocks.single })
})

describe('fetchSessionEarnings', () => {
  test('forwards the session id to the get_session_earnings RPC as p_session_id', async () => {
    mocks.single.mockResolvedValueOnce({ data: { base: 2, bonus: 1 }, error: null })

    await fetchSessionEarnings('session-1')

    expect(mocks.rpc).toHaveBeenCalledWith('get_session_earnings', { p_session_id: 'session-1' })
  })

  test('resolves with the row the RPC returns', async () => {
    mocks.single.mockResolvedValueOnce({ data: { base: 2, bonus: 1 }, error: null })

    await expect(fetchSessionEarnings('session-1')).resolves.toEqual({ base: 2, bonus: 1 })
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.single.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })

    await expect(fetchSessionEarnings('session-1')).rejects.toThrow('boom')
    expect(logger.error).toHaveBeenCalledWith('boom')
  })
})

describe('fetchPaperclipBalance', () => {
  beforeEach(() => {
    mocks.rpc.mockReset()
  })

  test('calls get_paperclip_balance and resolves with the whole-clip balance', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 7, error: null })

    await expect(fetchPaperclipBalance()).resolves.toBe(7)
    expect(mocks.rpc).toHaveBeenCalledWith('get_paperclip_balance')
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(fetchPaperclipBalance()).rejects.toThrow('down')
    expect(logger.error).toHaveBeenCalledWith('down')
  })

  test.each([[null], ['7'], [1.5]])('rejects the malformed balance %j', async (data) => {
    mocks.rpc.mockResolvedValueOnce({ data, error: null })

    await expect(fetchPaperclipBalance()).rejects.toThrow(
      'get_paperclip_balance returned a malformed balance'
    )
    expect(logger.error).toHaveBeenCalledWith('get_paperclip_balance returned a malformed balance')
  })
})

describe('awardPaperclips', () => {
  const awards = [{ key: 'study.card_passed', occasion: 'session:s1:passes:5', amount: 1 }]

  beforeEach(() => {
    mocks.rpc.mockReset()
  })

  test('sends the awards as p_awards and resolves with the returned balance', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 12, error: null })

    await expect(awardPaperclips(awards)).resolves.toBe(12)
    expect(mocks.rpc).toHaveBeenCalledWith('award_paperclips', { p_awards: awards })
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'refused' } })

    await expect(awardPaperclips(awards)).rejects.toThrow('award_paperclips failed: refused')
    expect(logger.error).toHaveBeenCalledWith('award_paperclips failed: refused')
  })

  test('rejects a malformed balance', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'x', error: null })

    await expect(awardPaperclips(awards)).rejects.toThrow(
      'award_paperclips returned a malformed balance'
    )
  })
})
