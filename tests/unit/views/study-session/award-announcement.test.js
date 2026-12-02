import { describe, test, expect } from 'vite-plus/test'
import {
  NO_ANNOUNCEMENTS,
  announcementOf,
  currentAnnouncement,
  enqueueAwards,
  labelOf,
  settleAnnouncement
} from '@/views/study-session/award-announcement'

const PASS = { kind: 'bank-score', clips: 5, recover: false }
const CLOSE = { kind: 'bank-score', clips: 1, recover: false }
const STREAK = { kind: 'bank-score', clips: 2, recover: false }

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
  test('announces a banked score under its clip count', () => {
    expect(announcementOf(PASS)).toEqual({
      key: 'bank-score-5',
      reward: 'study.session_score',
      amount: 0,
      step: 0
    })
  })

  test('carries its step in the award run', () => {
    expect(announcementOf(STREAK, 2).step).toBe(2)
  })

  test('never announces a recovered score', () => {
    expect(announcementOf({ ...PASS, recover: true })).toBeNull()
  })
})

describe('labelOf', () => {
  test('a session score reads the payout card label', () => {
    expect(labelOf('study.session_score')).toEqual({
      key: 'session-payout.session-score-card-label',
      params: {}
    })
  })
})

describe('enqueueAwards', () => {
  test('starts with nothing to announce', () => {
    expect(currentAnnouncement(NO_ANNOUNCEMENTS)).toBeNull()
  })

  test('the first award becomes the current announcement', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [PASS])

    expect(currentAnnouncement(queued)).toEqual({
      key: 'bank-score-5',
      reward: 'study.session_score',
      amount: 0,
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

    expect(currentAnnouncement(queued)).toMatchObject({ key: 'bank-score-1', step: 0 })
  })

  test('a later award waits behind the current one', () => {
    const queued = enqueueAwards(NO_ANNOUNCEMENTS, [PASS, CLOSE])

    expect(currentAnnouncement(queued).key).toBe('bank-score-5')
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
      'bank-score-5',
      'bank-score-1',
      'bank-score-2'
    ])
    expect(queue).toBe(NO_ANNOUNCEMENTS)
  })

  test('settling an empty queue leaves it empty', () => {
    expect(settleAnnouncement(NO_ANNOUNCEMENTS)).toBe(NO_ANNOUNCEMENTS)
  })
})
