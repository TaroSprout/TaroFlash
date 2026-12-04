import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({ supabase: { rpc: mocks.rpc } }))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { callRpc } from '@/api/rpc'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
})

describe('callRpc', () => {
  test('calls the function with its args and parses the data under its name', async () => {
    const parse = vi.fn(() => 'parsed')
    mocks.rpc.mockResolvedValueOnce({ data: { raw: 1 }, error: null })

    await expect(callRpc('do_thing', { p_x: 1 }, parse)).resolves.toBe('parsed')
    expect(mocks.rpc).toHaveBeenCalledWith('do_thing', { p_x: 1 })
    expect(parse).toHaveBeenCalledWith({ raw: 1 }, 'do_thing')
  })

  test('logs and throws, without parsing, when the function errors', async () => {
    const parse = vi.fn()
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(callRpc('do_thing', {}, parse)).rejects.toThrow('do_thing failed: down')
    expect(logger.error).toHaveBeenCalledWith('do_thing failed: down')
    expect(parse).not.toHaveBeenCalled()
  })
})
