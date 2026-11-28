import { computed, ref, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { Rating, type Grade } from 'ts-fsrs'
import { cardPassed, occasion, sessionCompletionBonus } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { useRewardStore } from '@/stores/rewards'
import type { CardReviewResult } from '@type/study-session'

export type StudyEarnings = {
  base: number
  bonus: number
  balance: number
  settled: boolean
}

type StudyPass = {
  card_id: number
  card: Card
}

type RestoredSession = {
  cards: readonly Card[]
  results: readonly CardReviewResult[]
  completed: boolean
}

type StudyRewardsOptions = {
  session_id: MaybeRefOrGetter<string>
  cards: MaybeRefOrGetter<readonly Card[]>
}

const PASSES_PER_CLIP = 5
const MIN_DIFFICULTY = 1
const MID_LEVEL_DIFFICULTY = 4
const TOP_LEVEL_DIFFICULTY = 7

function bonusLevel(difficulties: readonly number[]): number {
  if (difficulties.length === 0) return 0

  const total = difficulties.reduce(
    (sum, difficulty) => sum + Math.max(difficulty, MIN_DIFFICULTY),
    0
  )
  const average = total / difficulties.length

  if (average < MID_LEVEL_DIFFICULTY) return 1
  if (average < TOP_LEVEL_DIFFICULTY) return 2

  return 3
}

function clipCounts(pass_count: number): number[] {
  const clips = Math.floor(pass_count / PASSES_PER_CLIP)

  return Array.from({ length: clips }, (_, clip) => (clip + 1) * PASSES_PER_CLIP)
}

function passOf(card: Card): StudyPass {
  return { card_id: card.id, card }
}

function passDifficulty(pass: StudyPass, live_by_id: ReadonlyMap<number, Card>): number {
  const card = live_by_id.get(pass.card_id) ?? pass.card

  return card.review?.difficulty ?? MIN_DIFFICULTY
}

function restoredPasses(cards: readonly Card[], results: readonly CardReviewResult[]): StudyPass[] {
  const passing = results.filter((result) => result.passed)
  const passed_ids = passing.map(({ card_id }) => card_id)
  const passed = new Set(passed_ids)

  return cards.filter(({ id }) => passed.has(id)).map(passOf)
}

export function useStudyRewards({ session_id, cards }: StudyRewardsOptions) {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()

  const passes = shallowRef<StudyPass[]>([])
  const bonus = ref(0)

  const earnings = computed<StudyEarnings | null>(() => {
    const balance = rewards.balance

    if (balance === undefined) return null

    const base = Math.floor(passes.value.length / PASSES_PER_CLIP)

    return { base, bonus: bonus.value, balance, settled: rewards.settled }
  })

  function live(): boolean {
    return isLive('session_rewards', false)
  }

  function awardPassClip(count: number, recover = false): void {
    const session = toValue(session_id)
    const id = occasion('session', session, 'passes', count)

    rewards.award(cardPassed, id, cardPassed.amount, { recover })
  }

  function passed(card: Card, grade: Grade): void {
    if (grade === Rating.Again) return
    if (passes.value.some(({ card_id }) => card_id === card.id)) return

    const pass = passOf(card)

    passes.value = [...passes.value, pass]

    const count = passes.value.length

    if (live() && count % PASSES_PER_CLIP === 0) awardPassClip(count)
  }

  function awardBonus(recover: boolean): void {
    const live_cards = toValue(cards)
    const live_entries = live_cards.map((card): [number, Card] => [card.id, card])
    const live_by_id = new Map(live_entries)
    const difficulties = passes.value.map((pass) => passDifficulty(pass, live_by_id))

    bonus.value = bonusLevel(difficulties)

    if (bonus.value <= 0) return

    const session = toValue(session_id)
    const id = occasion('session', session)

    rewards.award(sessionCompletionBonus, id, bonus.value, { recover })
  }

  function restore({ cards, results, completed }: RestoredSession): void {
    passes.value = restoredPasses(cards, results)
    bonus.value = 0

    if (!live()) return

    for (const count of clipCounts(passes.value.length)) awardPassClip(count, true)

    if (completed) awardBonus(true)
  }

  function finish(): void {
    if (!live()) return

    awardBonus(false)
  }

  return { earnings, passed, restore, finish }
}
