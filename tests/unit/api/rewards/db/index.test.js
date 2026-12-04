import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  single: vi.fn()
}))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { fetchPaperclipBalance } from '@/api/rewards/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
  mocks.single.mockReset()
  mocks.rpc.mockReturnValue({ single: mocks.single })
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
