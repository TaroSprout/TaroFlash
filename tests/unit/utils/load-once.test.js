import { describe, test, expect, vi } from 'vite-plus/test'
import { createLoadOnce } from '@/utils/load-once'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('createLoadOnce', () => {
  test('starts one load per key however many times it is asked', async () => {
    const start = vi.fn((key) => Promise.resolve(`value:${key}`))
    const loads = createLoadOnce(start)

    const results = await Promise.all([loads.load('a'), loads.load('a')])
    await loads.load('a')

    expect(results).toEqual(['value:a', 'value:a'])
    expect(start).toHaveBeenCalledOnce()
  })

  test('keys load independently', async () => {
    const start = vi.fn((key) => Promise.resolve(key))
    const loads = createLoadOnce(start)

    await Promise.all([loads.load('a'), loads.load('b')])

    expect(start).toHaveBeenCalledTimes(2)
  })

  test('loadEach returns one promise per key in order', async () => {
    const loads = createLoadOnce((key) => Promise.resolve(key.toUpperCase()))

    await expect(Promise.all(loads.loadEach(['a', 'b']))).resolves.toEqual(['A', 'B'])
  })

  test('a failed load rejects with its error and is forgotten so the next call retries', async () => {
    const start = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('ok')
    const loads = createLoadOnce(start)

    await expect(loads.load('a')).rejects.toThrow('boom')
    await expect(loads.load('a')).resolves.toBe('ok')

    expect(start).toHaveBeenCalledTimes(2)
  })

  test('a stale failure does not delete a newer entry for the same key', async () => {
    const first = deferred()
    const second = deferred()
    const start = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const loads = createLoadOnce(start)

    const stale = loads.load('a')
    const stale_outcome = expect(stale).rejects.toThrow('late')
    loads.clear()
    const fresh = loads.load('a')

    first.reject(new Error('late'))
    await stale_outcome

    expect(loads.load('a')).toBe(fresh)
    expect(start).toHaveBeenCalledTimes(2)
  })

  test('clear lets every key load again', async () => {
    const start = vi.fn((key) => Promise.resolve(key))
    const loads = createLoadOnce(start)
    await loads.load('a')

    loads.clear()
    await loads.load('a')

    expect(start).toHaveBeenCalledTimes(2)
  })
})
