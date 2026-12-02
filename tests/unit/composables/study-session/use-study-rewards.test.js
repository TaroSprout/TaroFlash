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

import { sessionScore } from '@shared/rewards'
import {
  useSessionEarnings,
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'
import { scoreOf } from '@/views/study-session/session-score'

function answer(card_id, { passed = true, weight = 1 } = {}) {
  return { card_id, passed, weight }
}

function passes(count, options) {
  return Array.from({ length: count }, (_, index) => answer(index + 1, options))
}

function makeRecord(answers = []) {
  return {
    session_id: 's1',
    deck_ids: [1],
    queue: [1, 2, 3],
    phase: 'studying',
    entries: [],
    answers
  }
}

const ZERO = {
  awards: { 'study.session_score': 0 },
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
      'banks the session score under the session score occasion with recover %s',
      (recover) => {
        rewards.award({ kind: 'bank-score', clips: 3, recover, session_id: 's1' })

        expect(award).toHaveBeenCalledExactlyOnceWith(sessionScore, 'session:s1:score', 3, {
          recover
        })
      }
    )

    test('reads the session id from the award effect', () => {
      rewards.award({ kind: 'bank-score', clips: 1, recover: false, session_id: 's2' })

      expect(award).toHaveBeenCalledWith(sessionScore, 'session:s2:score', 1, { recover: false })
    })

    test('pays without checking the capability itself', () => {
      rewards.award({ kind: 'bank-score', clips: 1, recover: false, session_id: 's1' })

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
        () => (record.value ? scoreOf(record.value) : null),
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

    test('banks the whole clips of the session score', () => {
      record.value = makeRecord(passes(16))

      expect(rewards.earnings.value).toEqual({
        awards: { 'study.session_score': 3 },
        balance: 10,
        settled: true
      })
    })

    test('banks nothing below one whole clip', () => {
      record.value = makeRecord([...passes(4), answer(5, { passed: false })])

      expect(rewards.earnings.value).toEqual(ZERO)
    })

    test('is null while rewards are off, and counts the session once they are on', () => {
      enabled.value = false
      record.value = makeRecord(passes(5))

      expect(rewards.earnings.value).toBeNull()

      enabled.value = true

      expect(rewards.earnings.value).toMatchObject({ awards: { 'study.session_score': 1 } })
    })

    test('replacing the record discards the earlier earnings', () => {
      record.value = makeRecord(passes(12))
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
