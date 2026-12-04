import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { webStorage } from '@/stores/sync/device-storage'
import { clearDeviceStorage, otherTab } from '@tests/helpers/device-storage'

function heard(handler, calls) {
  return vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(calls))
}

beforeEach(async () => {
  await clearDeviceStorage()
})

describe('webStorage', () => {
  test('runs where BroadcastChannel exists', () => {
    expect(typeof BroadcastChannel).toBe('function')
  })

  test('keys returns only the keys under the prefix', async () => {
    await webStorage.set('ledger-outbox:m1:a', '1')
    await webStorage.set('ledger-outbox:m1:b', '2')
    await webStorage.set('ledger-outbox:m10:c', '3')
    await webStorage.set('reviews-outbox:m1:d', '4')

    expect((await webStorage.keys('ledger-outbox:m1:')).sort()).toEqual([
      'ledger-outbox:m1:a',
      'ledger-outbox:m1:b'
    ])
  })

  test('get of a missing key is null', async () => {
    expect(await webStorage.get('missing')).toBeNull()
  })

  test('set overwrites the stored value', async () => {
    await webStorage.set('key', 'first')
    await webStorage.set('key', 'second')

    expect(await webStorage.get('key')).toBe('second')
  })

  test('remove deletes the key', async () => {
    await webStorage.set('key', 'value')

    await webStorage.remove('key')

    expect(await webStorage.get('key')).toBeNull()
    expect(await webStorage.keys('')).toEqual([])
  })
})

describe('webStorage.watch', () => {
  test('passes on a key another tab changed', async () => {
    const handler = vi.fn()
    const stop = webStorage.watch(handler)

    otherTab().postMessage('ledger-outbox:m1:a')
    await heard(handler, 1)

    expect(handler).toHaveBeenCalledWith('ledger-outbox:m1:a')
    stop()
  })

  test('tells other tabs about a set once its value is readable', async () => {
    const reads = []
    const listener = vi.fn(({ data }) => reads.push(webStorage.get(data)))
    otherTab().addEventListener('message', listener)

    await webStorage.set('ledger-outbox:m1:a', 'value')
    await heard(listener, 1)

    expect(listener.mock.calls[0][0].data).toBe('ledger-outbox:m1:a')
    expect(await reads[0]).toBe('value')
    otherTab().removeEventListener('message', listener)
  })

  test('tells other tabs about a remove once the key is gone', async () => {
    await webStorage.set('ledger-outbox:m1:a', 'value')
    const reads = []
    const listener = vi.fn(({ data }) => reads.push(webStorage.get(data)))
    otherTab().addEventListener('message', listener)

    await webStorage.remove('ledger-outbox:m1:a')
    await heard(listener, 1)

    expect(listener.mock.calls[0][0].data).toBe('ledger-outbox:m1:a')
    expect(await reads[0]).toBeNull()
    otherTab().removeEventListener('message', listener)
  })

  test('stays quiet for a change this tab made', async () => {
    const handler = vi.fn()
    const stop = webStorage.watch(handler)

    await webStorage.set('ledger-outbox:m1:a', 'value')
    await webStorage.remove('ledger-outbox:m1:a')
    otherTab().postMessage('marker')
    await heard(handler, 1)

    expect(handler.mock.calls).toEqual([['marker']])
    stop()
  })

  test('stops once unsubscribed', async () => {
    const handler = vi.fn()
    const still = vi.fn()
    const stop = webStorage.watch(handler)
    const stopStill = webStorage.watch(still)
    otherTab().postMessage('first')
    await heard(handler, 1)

    stop()
    otherTab().postMessage('second')
    await heard(still, 2)

    expect(handler).toHaveBeenCalledOnce()
    stopStill()
  })
})
