import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { rewardStore, inventoryStore } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return {
    rewardStore: reactive({ award: () => 0 }),
    inventoryStore: reactive({
      startingLoadout: [],
      loadoutReady: () => Promise.resolve(),
      ownedCountOf: () => 0
    })
  }
})

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventoryStore }))

import { lastCard, roundCleared, scoreLadder, synergy } from '@shared/rewards'
import {
  useRoundLoadout,
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'

let award

beforeEach(() => {
  award = vi.fn()
  rewardStore.award = award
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
    test('banks a ladder step under the score ladder occasion', () => {
      rewards.award({ kind: 'bank-score', key: scoreLadder.key, clips: 3, session_id: 's1' })

      expect(award).toHaveBeenCalledExactlyOnceWith(scoreLadder, 'session:s1:ladder', 3)
    })

    test('banks a clear under the round cleared occasion', () => {
      rewards.award({ kind: 'bank-score', key: roundCleared.key, clips: 13, session_id: 's1' })

      expect(award).toHaveBeenCalledExactlyOnceWith(roundCleared, 'session:s1:cleared', 13)
    })

    test('banks a last card under the last card occasion', () => {
      rewards.award({ kind: 'bank-score', key: lastCard.key, clips: 5, session_id: 's1' })

      expect(award).toHaveBeenCalledExactlyOnceWith(lastCard, 'session:s1:last-card', 5)
    })

    test('banks synergy under the synergy occasion', () => {
      rewards.award({ kind: 'bank-score', key: synergy.key, clips: 4, session_id: 's1' })

      expect(award).toHaveBeenCalledExactlyOnceWith(synergy, 'session:s1:synergy', 4)
    })

    test('reads the session id from the award effect', () => {
      rewards.award({ kind: 'bank-score', key: scoreLadder.key, clips: 1, session_id: 's2' })

      expect(award).toHaveBeenCalledWith(scoreLadder, 'session:s2:ladder', 1)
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

  describe('grant', () => {
    test.each([
      [0, 'session:s1:loot:0'],
      [1, 'session:s1:loot:1']
    ])('grants drop %i under its own loot occasion', (index, occasion) => {
      const grantItem = vi.fn()
      inventoryStore.grantItem = grantItem

      rewards.grant({ kind: 'grant-loot', key: 'grit', index, session_id: 's1' })

      expect(grantItem).toHaveBeenCalledExactlyOnceWith('grit', occasion)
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
