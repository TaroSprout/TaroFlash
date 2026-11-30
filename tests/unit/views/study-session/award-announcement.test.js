import { describe, test, expect } from 'vite-plus/test'
import {
  NO_ANNOUNCEMENTS,
  announcementOf,
  currentAnnouncement,
  enqueueAwards,
  labelOf,
  settleAnnouncement
} from '@/views/study-session/award-announcement'

const PASS = { kind: 'award-pass-clip', count: 5, recover: false }
const CLOSE = { kind: 'award-close-call', ordinal: 1, recover: false }
const STREAK = { kind: 'award-hot-streak', recover: false }

function drain(announcements) {
  const played = []
  let queue = announcements

  while (currentAnnouncement(queue)) {
    played.push(currentAnnouncement(queue))
    queue = settleAnnouncement(queue)
  }

  return { played, queue }
}

describe('announcementOf', () => {
  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: false }, 'pass-clip-5', 'study.pass_clip'],
    [{ kind: 'award-close-call', ordinal: 2, recover: false }, 'close-call-2', 'study.close_call'],
    [{ kind: 'award-hot-streak', recover: false }, 'hot-streak', 'study.hot_streak']
  ])('announces %o under %s', (effect, key, reward) => {
    expect(announcementOf(effect)).toEqual({ key, reward, amount: 1, step: 0 })
  })

  test('carries its step in the award run', () => {
    const announcement = announcementOf({ kind: 'award-hot-streak', recover: false }, 2)

    expect(announcement.step).toBe(2)
  })

  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: true }],
    [{ kind: 'award-close-call', ordinal: 2, recover: true }],
    [{ kind: 'award-hot-streak', recover: true }]
  ])('never announces a recovered %o', (effect) => {
    expect(announcementOf(effect)).toBeNull()
  })

  test('gives each pass clip moment its own key', () => {
    const first = announcementOf({ kind: 'award-pass-clip', count: 5, recover: false })
    const second = announcementOf({ kind: 'award-pass-clip', count: 10, recover: false })

    expect(first.key).not.toBe(second.key)
  })
})

describe('labelOf', () => {
  test.each([
    ['study.pass_clip', 'study-session.award-announcement.pass-clip-label'],
    ['study.close_call', 'study-session.award-announcement.close-call-label'],
    ['study.hot_streak', 'study-session.award-announcement.hot-streak-label']
  ])('%s reads its own label', (reward, key) => {
    expect(labelOf(reward)).toEqual({ key, params: {} })
  })
})

describe('enqueueAwards', () => {
  test('starts with nothing to announce', () => {
    expect(currentAnnouncement(NO_ANNOUNCEMENTS)).toBeNull()
  })

  test('the first award becomes the current announcement', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [PASS])

    expect(currentAnnouncement(queued)).toEqual({
      key: 'pass-clip-5',
      reward: 'study.pass_clip',
      amount: 1,
      step: 0
    })
  })

  test('numbers each award in a run so its sound climbs the ladder', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [PASS, CLOSE, STREAK])

    expect(drain(queued).played.map((announcement) => announcement.step)).toEqual([0, 1, 2])
  })

  test('keeps climbing across a later batch while the run is still playing', () => {
    const first = enqueueAwards(NO_ANNOUNCEMENTS, [PASS])

    const second = enqueueAwards(first, [CLOSE])

    expect(second.queue.map((announcement) => announcement.step)).toEqual([0, 1])
  })

  test('starts the next run back on the first step', () => {
    const { queue } = drain(enqueueAwards(NO_ANNOUNCEMENTS, [PASS, CLOSE]))

    const next = enqueueAwards(queue, [STREAK])

    expect(currentAnnouncement(next).step).toBe(0)
  })

  test('a dropped award takes no step', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [{ ...PASS, recover: true }, CLOSE])

    expect(currentAnnouncement(queued)).toMatchObject({ key: 'close-call-1', step: 0 })
  })

  test('a later award waits behind the current one', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [PASS, CLOSE])

    expect(currentAnnouncement(queued).key).toBe('pass-clip-5')
  })

  test('drops a recovered award', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [{ ...PASS, recover: true }])

    expect(currentAnnouncement(queued)).toBeNull()
  })

  test('returns the same queue when no award arrives', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [PASS])

    expect(enqueueAwards(queued, [])).toBe(queued)
  })
})

describe('settleAnnouncement', () => {
  test('plays the queued awards in turn, then empties', () => {
    const { played, queue } = drain(enqueueAwards(NO_ANNOUNCEMENTS, [PASS, CLOSE, STREAK]))

    expect(played.map((announcement) => announcement.key)).toEqual([
      'pass-clip-5',
      'close-call-1',
      'hot-streak'
    ])
    expect(queue).toBe(NO_ANNOUNCEMENTS)
  })

  test('settling an empty queue leaves it empty', () => {
    expect(settleAnnouncement(NO_ANNOUNCEMENTS)).toBe(NO_ANNOUNCEMENTS)
  })
})
