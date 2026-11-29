import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { useAwardAnnouncer } from '@/views/study-session/composables/award-announcer'

const PASS = { kind: 'award-pass-clip', count: 5, recover: false }
const CLOSE = { kind: 'award-close-call', ordinal: 1, recover: false }
const STREAK = { kind: 'award-hot-streak', recover: false }

function makeAnnouncer(live = true) {
  return useAwardAnnouncer({ isLive: () => live })
}

describe('enqueue', () => {
  test('starts with nothing to announce', () => {
    const announcer = makeAnnouncer()

    expect(announcer.current.value).toBeNull()
  })

  test('the first award becomes the current announcement', () => {
    const announcer = makeAnnouncer()

    announcer.enqueue(PASS)

    expect(announcer.current.value).toEqual({
      key: 'pass-clip-5',
      reward: 'study.pass_clip',
      amount: 1,
      step: 0
    })
  })

  test('numbers each award in a run so its sound climbs the ladder', () => {
    const announcer = makeAnnouncer()
    announcer.enqueue(PASS)
    announcer.enqueue(CLOSE)
    announcer.enqueue(STREAK)

    const steps = [0, 1, 2].map(() => {
      const step = announcer.current.value.step
      announcer.settle()
      return step
    })

    expect(steps).toEqual([0, 1, 2])
  })

  test('starts the next run back on the first step', () => {
    const announcer = makeAnnouncer()
    announcer.enqueue(PASS)
    announcer.enqueue(CLOSE)
    announcer.settle()
    announcer.settle()

    announcer.enqueue(STREAK)

    expect(announcer.current.value.step).toBe(0)
  })

  test('a dropped award takes no step', () => {
    const announcer = makeAnnouncer()
    announcer.enqueue({ ...PASS, recover: true })

    announcer.enqueue(CLOSE)

    expect(announcer.current.value.step).toBe(0)
  })

  test('a later award waits behind the current one', () => {
    const announcer = makeAnnouncer()

    announcer.enqueue(PASS)
    announcer.enqueue(CLOSE)

    expect(announcer.current.value.key).toBe('pass-clip-5')
  })

  test('drops a recovered award', () => {
    const announcer = makeAnnouncer()

    announcer.enqueue({ ...PASS, recover: true })

    expect(announcer.current.value).toBeNull()
  })

  test('drops every award while rewards are not live', () => {
    const announcer = makeAnnouncer(false)

    announcer.enqueue(PASS)
    announcer.enqueue(STREAK)

    expect(announcer.current.value).toBeNull()
  })
})

describe('settle', () => {
  test('plays the queued awards in turn', () => {
    const announcer = makeAnnouncer()
    announcer.enqueue(PASS)
    announcer.enqueue(CLOSE)
    announcer.enqueue(STREAK)

    const played = [announcer.current.value.key]
    announcer.settle()
    played.push(announcer.current.value.key)
    announcer.settle()
    played.push(announcer.current.value.key)
    announcer.settle()

    expect(played).toEqual(['pass-clip-5', 'close-call-1', 'hot-streak'])
    expect(announcer.current.value).toBeNull()
  })
})

describe('drained', () => {
  test('resolves at once when nothing is queued', async () => {
    const announcer = makeAnnouncer()
    const resolved = vi.fn()

    void announcer.drained().then(resolved)
    await flushPromises()

    expect(resolved).toHaveBeenCalledOnce()
  })

  test('waits until the last queued award settles', async () => {
    const announcer = makeAnnouncer()
    const resolved = vi.fn()
    announcer.enqueue(PASS)
    announcer.enqueue(CLOSE)

    void announcer.drained().then(resolved)
    announcer.settle()
    await flushPromises()

    expect(resolved).not.toHaveBeenCalled()

    announcer.settle()
    await flushPromises()

    expect(resolved).toHaveBeenCalledOnce()
  })

  test('resolves every waiter once the queue empties', async () => {
    const announcer = makeAnnouncer()
    const first = vi.fn()
    const second = vi.fn()
    announcer.enqueue(STREAK)

    void announcer.drained().then(first)
    void announcer.drained().then(second)
    announcer.settle()
    await flushPromises()

    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
  })
})
