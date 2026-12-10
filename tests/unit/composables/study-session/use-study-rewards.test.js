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
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'

let award

beforeEach(() => {
  award = vi.fn()
  rewardStore.award = award
  paperclipStore.balance = 10
  inventoryStore.startingLoadout = []
})

describe('useStudyRewardsPort', () => {
  let rewards

  beforeEach(() => {
    rewards = useStudyRewardsPort()
  })

  describe('loadout', () => {
    test('reads the starting loadout from the inventory', () => {
      inventoryStore.startingLoadout = ['beginners_luck', 'steady_hand']

      expect(rewards.loadout()).toEqual(['beginners_luck', 'steady_hand'])
    })

    test('is null while the inventory is still loading', () => {
      inventoryStore.startingLoadout = null

      expect(rewards.loadout()).toBeNull()
    })

    test('follows the inventory as it changes', () => {
      inventoryStore.startingLoadout = []
      const first = rewards.loadout()
      inventoryStore.startingLoadout = ['steady_hand']

      expect(first).toEqual([])
      expect(rewards.loadout()).toEqual(['steady_hand'])
    })
  })

  describe('loadoutSettled', () => {
    test("hands back the inventory's own wait for its reads", () => {
      const ready = Promise.resolve()
      inventoryStore.loadoutReady = vi.fn(() => ready)

      expect(rewards.loadoutSettled()).toBe(ready)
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
    test('spends the fired keys under the session spend occasion', () => {
      const spendCharges = vi.fn()
      inventoryStore.spendCharges = spendCharges

      rewards.spend({ kind: 'spend-charges', keys: ['beginners_luck'], session_id: 's1' })

      expect(spendCharges).toHaveBeenCalledExactlyOnceWith(['beginners_luck'], 'session:s1:spend')
    })

    test('spends every fired key under the one session spend occasion', () => {
      const spendCharges = vi.fn()
      inventoryStore.spendCharges = spendCharges

      rewards.spend({
        kind: 'spend-charges',
        keys: ['beginners_luck', 'steady_hand'],
        session_id: 's1'
      })

      expect(spendCharges).toHaveBeenCalledExactlyOnceWith(
        ['beginners_luck', 'steady_hand'],
        'session:s1:spend'
      )
    })
  })

  describe('charges', () => {
    test('counts the owned charges of every hand power-up', () => {
      inventoryStore.ownedCountOf = (key) => (key === 'draw_again' ? 4 : 0)

      expect(rewards.charges()).toEqual({ draw_again: 4 })
    })
  })

  describe('play', () => {
    test.each([
      [0, 'session:s1:play:0:0'],
      [1, 'session:s1:play:1:0']
    ])('spends play %i under its own play occasion', (play, occasion) => {
      const spendCharges = vi.fn()
      inventoryStore.spendCharges = spendCharges

      rewards.play({ kind: 'spend-play', key: 'draw_again', play, session_id: 's1' })

      expect(spendCharges).toHaveBeenCalledExactlyOnceWith(['draw_again'], occasion)
    })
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
