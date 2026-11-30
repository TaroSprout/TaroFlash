import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowRef } from 'vue'

const { rewardStore, paperclipStore, isLiveMock } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return {
    rewardStore: reactive({ settled: true, award: () => 0 }),
    paperclipStore: reactive({ balance: 10 }),
    isLiveMock: vi.fn()
  }
})

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

vi.mock('@/api/capabilities', () => ({ useCapabilities: () => ({ isLive: isLiveMock }) }))

import { closeCall, hotStreak, passClip } from '@shared/rewards'
import {
  useSessionEarnings,
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'
import { heldAwardsOf } from '@/views/study-session/session-rewards'

const S1_STREAK_TARGET = 10

function entry(card_id, { passed = true, save = 'saved', retrievability } = {}) {
  const graded = { card_id, result: { card_id, passed }, review: {}, prior: {}, save }

  return retrievability === undefined ? graded : { ...graded, retrievability }
}

function passes(count, options) {
  return Array.from({ length: count }, (_, index) => entry(index + 1, options))
}

function makeRecord({ entries = [], ...overrides } = {}) {
  const answers = entries.map(({ card_id, result }) => ({ card_id, passed: result.passed }))

  return {
    session_id: 's1',
    deck_ids: [1],
    queue: [1, 2, 3],
    phase: 'studying',
    entries,
    answers,
    ...overrides
  }
}

const ZERO = {
  awards: { 'study.pass_clip': 0, 'study.close_call': 0, 'study.hot_streak': 0 },
  balance: 10,
  settled: true
}

let award
let record

beforeEach(() => {
  award = vi.fn()
  rewardStore.award = award
  paperclipStore.balance = 10
  rewardStore.settled = true
  isLiveMock.mockReset().mockReturnValue(true)
  record = shallowRef(makeRecord())
})

describe('useStudyRewardsPort', () => {
  let rewards

  beforeEach(() => {
    rewards = useStudyRewardsPort()
  })

  describe('enabled', () => {
    test.each([true, false])('reports the session_rewards capability when it is %s', (live) => {
      isLiveMock.mockReturnValue(live)

      expect(rewards.enabled()).toBe(live)
      expect(isLiveMock).toHaveBeenCalledWith('session_rewards', false)
    })
  })

  describe('award', () => {
    test.each([false, true])(
      'pays a pass clip under its pass-count occasion with recover %s',
      (recover) => {
        rewards.award({ kind: 'award-pass-clip', count: 11, recover, session_id: 's1' })

        expect(award).toHaveBeenCalledExactlyOnceWith(passClip, 'session:s1:passes:11', 1, {
          recover
        })
      }
    )

    test.each([false, true])(
      'pays a close call under its ordinal occasion with recover %s',
      (recover) => {
        rewards.award({ kind: 'award-close-call', ordinal: 2, recover, session_id: 's1' })

        expect(award).toHaveBeenCalledExactlyOnceWith(closeCall, 'session:s1:close-call:2', 1, {
          recover
        })
      }
    )

    test.each([false, true])(
      'pays the hot streak under the session streak occasion with recover %s',
      (recover) => {
        rewards.award({ kind: 'award-hot-streak', recover, session_id: 's1' })

        expect(award).toHaveBeenCalledExactlyOnceWith(hotStreak, 'session:s1:hot-streak', 1, {
          recover
        })
      }
    )

    test('reads the session id from the award effect', () => {
      rewards.award({ kind: 'award-pass-clip', count: 7, recover: false, session_id: 's2' })

      expect(award).toHaveBeenCalledWith(passClip, 'session:s2:passes:7', 1, { recover: false })
    })

    test('pays without checking the capability itself', () => {
      rewards.award({ kind: 'award-pass-clip', count: 5, recover: false, session_id: 's1' })

      expect(isLiveMock).not.toHaveBeenCalled()
      expect(award).toHaveBeenCalledOnce()
    })

    test('exposes no finish step', () => {
      expect(rewards).not.toHaveProperty('finish')
    })
  })
})

describe('useSessionEarnings', () => {
  let enabled
  let rewards

  beforeEach(() => {
    enabled = shallowRef(true)
    rewards = {
      earnings: useSessionEarnings(
        () => (record.value ? heldAwardsOf(record.value) : null),
        () => enabled.value
      )
    }
  })

  describe('earnings', () => {
    test('is null until the balance is known', () => {
      paperclipStore.balance = undefined

      expect(rewards.earnings.value).toBeNull()
    })

    test('starts at zero with the shown balance', () => {
      expect(rewards.earnings.value).toEqual(ZERO)
    })

    test('is zero before the record exists', () => {
      record.value = null

      expect(rewards.earnings.value).toEqual(ZERO)
    })

    test('counts each award type earned this session', () => {
      const entries = [...passes(16), entry(40, { retrievability: 0.6 })]
      record.value = makeRecord({ entries })

      expect(rewards.earnings.value).toEqual({
        awards: { 'study.pass_clip': 3, 'study.close_call': 1, 'study.hot_streak': 1 },
        balance: 10,
        settled: true
      })
    })

    test('skips entries that did not pass', () => {
      const entries = [...passes(4), entry(5, { passed: false })]
      record.value = makeRecord({ entries })

      expect(rewards.earnings.value).toEqual(ZERO)
    })

    test.each(['pending', 'failed'])('counts a pass whose save is %s', (save) => {
      record.value = makeRecord({ entries: passes(S1_STREAK_TARGET, { save }) })

      expect(rewards.earnings.value).toMatchObject({
        awards: { 'study.pass_clip': 1, 'study.hot_streak': 1 }
      })
    })

    test('is null while rewards are off, and counts the session once they are on', () => {
      enabled.value = false
      record.value = makeRecord({ entries: passes(5) })

      expect(rewards.earnings.value).toBeNull()

      enabled.value = true

      expect(rewards.earnings.value).toMatchObject({ awards: { 'study.pass_clip': 1 } })
    })

    test('replacing the record discards the earlier earnings', () => {
      record.value = makeRecord({ entries: passes(12) })
      record.value = makeRecord()

      expect(rewards.earnings.value).toEqual(ZERO)
    })

    test.each([true, false])('passes the store settled flag through when it is %s', (settled) => {
      rewardStore.settled = settled

      expect(rewards.earnings.value.settled).toBe(settled)
    })

    test('follows the shown balance', () => {
      paperclipStore.balance = 14

      expect(rewards.earnings.value).toMatchObject({ balance: 14 })
    })
  })
})
