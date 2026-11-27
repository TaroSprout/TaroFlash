import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { useBucketLoader } from '@/stores/rewards/buckets'
import { EMPTY_SNAPSHOT, bucketView, isLoaded } from '@/stores/rewards/ledger'
import { createSessionToken } from '@/stores/rewards/session'
import { E1, landedRow, rated } from '../../shared/rewards/fixtures.js'

const S1 = 'session:s1'
const ROWS = { events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1')] }

function setup(fetchBucket, signedIn = true) {
  const snapshot = shallowRef(EMPTY_SNAPSHOT)
  const token = createSessionToken()
  const fetch = vi.fn(fetchBucket)
  const loader = useBucketLoader({
    snapshot,
    fetchBucket: fetch,
    session: token.signal,
    signedIn: () => signedIn
  })

  return { snapshot, token, fetch, loader }
}

describe('useBucketLoader', () => {
  test('loads a bucket into the snapshot', async () => {
    const { snapshot, loader } = setup(async () => ROWS)

    await loader.ensure([S1])

    expect(isLoaded(snapshot.value, S1)).toBe(true)
    expect(bucketView(snapshot.value, S1).events).toHaveLength(1)
  })

  test('preload loads the bucket an event type and its fields name', async () => {
    const { fetch, snapshot, loader } = setup(async () => ROWS)

    await loader.preload('card.rated', { session_id: 's1' })

    expect(fetch).toHaveBeenCalledWith(S1)
    expect(isLoaded(snapshot.value, S1)).toBe(true)
  })

  test('preload does nothing when signed out', async () => {
    const { fetch, snapshot, loader } = setup(async () => ROWS, false)

    await loader.preload('session.finished', { session_id: 's1' })

    expect(fetch).not.toHaveBeenCalled()
    expect(isLoaded(snapshot.value, S1)).toBe(false)
  })

  test('loads each bucket at most once, concurrent or later', async () => {
    const { fetch, loader } = setup(async () => ROWS)

    await Promise.all([loader.ensure([S1]), loader.ensure([S1])])
    await loader.ensure([S1])

    expect(fetch).toHaveBeenCalledOnce()
  })

  test('fetches only the buckets not yet held', async () => {
    const { fetch, loader } = setup(async () => ({ events: [], payouts: [] }))
    await loader.ensure([S1])

    await loader.ensure([S1, 'session:s2'])

    expect(fetch.mock.calls.map(([bucket]) => bucket)).toEqual([S1, 'session:s2'])
  })

  test('a failed load does not throw out of ensure and leaves the bucket unloaded', async () => {
    const { snapshot, loader } = setup(async () => {
      throw new Error('offline')
    })

    await expect(loader.ensure([S1])).resolves.toBeUndefined()

    expect(isLoaded(snapshot.value, S1)).toBe(false)
  })

  test('retries a bucket after its load failed', async () => {
    const attempts = vi.fn()
    const { snapshot, loader } = setup(async () => {
      attempts()
      if (attempts.mock.calls.length === 1) throw new Error('offline')
      return ROWS
    })

    await loader.ensure([S1])
    await loader.ensure([S1])

    expect(attempts).toHaveBeenCalledTimes(2)
    expect(isLoaded(snapshot.value, S1)).toBe(true)
  })

  test('drops rows that land after the session was renewed', async () => {
    let release
    const { snapshot, token, loader } = setup(
      () =>
        new Promise((resolve) => {
          release = () => resolve(ROWS)
        })
    )

    const loading = loader.ensure([S1])
    token.renew()
    release()
    await loading

    expect(isLoaded(snapshot.value, S1)).toBe(false)
  })
})
