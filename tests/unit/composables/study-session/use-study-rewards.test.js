import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { rewardStore, paperclipStore, inventoryStore } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return {
    rewardStore: reactive({ award: () => 0 }),
    paperclipStore: reactive({ balance: 10 }),
    inventoryStore: reactive({
      startingLoadout: [],
      loadoutReady: () => Promise.resolve(),
      ownedCountOf: () => 0
    })
  }
})

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventoryStore }))

import { sessionScore } from '@shared/rewards'
import {
  usePaperclipBalance,
  useRoundLoadout,
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'

let award

beforeEach(() => {
  award = vi.fn()
  rewardStore.award = award
  paperclipStore.balance = 10
  inventoryStore.startingLoadout = []
  inventoryStore.loadoutReady = () => Promise.resolve()
  inventoryStore.ownedCountOf = () => 0
})

describe('useStudyRewardsPort', () => {
  let rewards

  beforeEach(() => {
    rewards = useStudyRewardsPort()
  })

  describe('powerUps', () => {
    test('starts with the starting loadout and the owned hand charges', () => {
      inventoryStore.startingLoadout = ['beginners_luck', 'steady_hand']
      inventoryStore.ownedCountOf = (key) => (key === 'draw_again' ? 4 : 0)

      expect(rewards.powerUps()).toEqual({
        equipped: ['beginners_luck', 'steady_hand'],
        charges: { draw_again: 4 }
      })
    })

    test('is null while the inventory is still loading', () => {
      inventoryStore.startingLoadout = null

      expect(rewards.powerUps()).toBeNull()
    })

    test('follows the inventory as it changes', () => {
      inventoryStore.startingLoadout = []
      const first = rewards.powerUps()
      inventoryStore.startingLoadout = ['steady_hand']

      expect(first.equipped).toEqual([])
      expect(rewards.powerUps().equipped).toEqual(['steady_hand'])
    })

    test('keeps the owned hand charges when it settles with no loadout', async () => {
      inventoryStore.startingLoadout = null
      inventoryStore.ownedCountOf = (key) => (key === 'draw_again' ? 3 : 0)

      await rewards.settled()

      expect(rewards.powerUps()).toEqual({ equipped: [], charges: { draw_again: 3 } })
    })
  })

  describe('settled', () => {
    test("waits on the inventory's own reads", async () => {
      inventoryStore.loadoutReady = vi.fn(() => Promise.resolve())

      await expect(rewards.settled()).resolves.toBeUndefined()
      expect(inventoryStore.loadoutReady).toHaveBeenCalledOnce()
    })
  })

  describe('award', () => {
    test('banks the session score under the session score occasion', () => {
      rewards.award({ kind: 'bank-score', clips: 3, session_id: 's1' })

      expect(award).toHaveBeenCalledExactlyOnceWith(sessionScore, 'session:s1:score', 3)
    })

    test('reads the session id from the award effect', () => {
      rewards.award({ kind: 'bank-score', clips: 1, session_id: 's2' })

      expect(award).toHaveBeenCalledWith(sessionScore, 'session:s2:score', 1)
    })

    test('exposes no finish step', () => {
      expect(rewards).not.toHaveProperty('finish')
    })
  })

  describe('spend', () => {
    test('spends a key fired by the finish under the session spend occasion', () => {
      const spendCharges = vi.fn()
      inventoryStore.spendCharges = spendCharges

      rewards.spend({
        kind: 'spend',
        key: 'beginners_luck',
        at: { kind: 'finish' },
        session_id: 's1'
      })

      expect(spendCharges).toHaveBeenCalledExactlyOnceWith(['beginners_luck'], 'session:s1:spend')
    })

    test('spends every fired key under the one session spend occasion', () => {
      const spendCharges = vi.fn()
      inventoryStore.spendCharges = spendCharges

      for (const key of ['beginners_luck', 'steady_hand']) {
        rewards.spend({ kind: 'spend', key, at: { kind: 'finish' }, session_id: 's1' })
      }

      expect(spendCharges.mock.calls).toEqual([
        [['beginners_luck'], 'session:s1:spend'],
        [['steady_hand'], 'session:s1:spend']
      ])
    })

    test.each([
      [0, 0, 'session:s1:play:0:0'],
      [1, 0, 'session:s1:play:1:0'],
      [1, 1, 'session:s1:play:1:1']
    ])('spends play %i charge %i under its own play occasion', (play, charge, occasion) => {
      const spendCharges = vi.fn()
      inventoryStore.spendCharges = spendCharges

      rewards.spend({
        kind: 'spend',
        key: 'draw_again',
        at: { kind: 'play', play, charge },
        session_id: 's1'
      })

      expect(spendCharges).toHaveBeenCalledExactlyOnceWith(['draw_again'], occasion)
    })
  })
})

describe('useRoundLoadout', () => {
  test('reads the equipped slots of the starting power-ups', () => {
    inventoryStore.startingLoadout = ['steady_hand']

    expect(useRoundLoadout(useStudyRewardsPort()).value).toEqual(['steady_hand'])
  })

  test('is empty while the inventory is still loading', () => {
    inventoryStore.startingLoadout = null

    expect(useRoundLoadout(useStudyRewardsPort()).value).toEqual([])
  })
})

describe('usePaperclipBalance', () => {
  test('is null until the balance is known', () => {
    paperclipStore.balance = undefined

    expect(usePaperclipBalance().value).toBeNull()
  })

  test('reads the shown balance', () => {
    expect(usePaperclipBalance().value).toBe(10)
  })

  test('follows the shown balance', () => {
    const balance = usePaperclipBalance()

    paperclipStore.balance = 14

    expect(balance.value).toBe(14)
  })
})
