import { computed, ref, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { Rating, type Grade } from 'ts-fsrs'
import { cardPassed, occasion, sessionCompletionBonus } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { useSessionEarningsQuery, type SessionEarnings } from '@/api/rewards'
import { useRewardStore } from '@/stores/rewards'
import type { CardReviewResult } from '@type/study-session'

export type StudyEarnings = SessionEarnings & { balance: number }

type StudyPass = {
  card_id: number
  difficulty: number
}

type RestoredSession = {
  cards: readonly Card[]
  results: readonly CardReviewResult[]
  completed: boolean
}

type StudyRewardsOptions = {
  session_id: MaybeRefOrGetter<string>
  restored_into_summary: MaybeRefOrGetter<boolean>
}

const PASSES_PER_CLIP = 5
const SESSION_BONUS_RATE = 0.2
const MIN_DIFFICULTY = 1
const DIFFICULTY_SPAN = 9
const DIFFICULTY_PRECISION = 1_000_000

const UNITS_PER_PAPERCLIP = Math.round(
  (DIFFICULTY_SPAN * DIFFICULTY_PRECISION) / SESSION_BONUS_RATE
)

function difficultyUnits({ difficulty }: StudyPass): number {
  const clamped = Math.max(difficulty, MIN_DIFFICULTY)

  return Math.round((clamped - MIN_DIFFICULTY) * DIFFICULTY_PRECISION)
}

function sessionBonus(passes: readonly StudyPass[]): number {
  const units = passes.map(difficultyUnits).reduce((sum, unit) => sum + unit, 0)

  return Math.floor(units / UNITS_PER_PAPERCLIP)
}

function cappedBonus(passes: readonly StudyPass[]): number {
  const earned = sessionBonus(passes)

  return Math.min(earned, sessionCompletionBonus.cap)
}

function clipCounts(pass_count: number): number[] {
  const clips = Math.floor(pass_count / PASSES_PER_CLIP)

  return Array.from({ length: clips }, (_, clip) => (clip + 1) * PASSES_PER_CLIP)
}

function passOf(card: Card): StudyPass {
  return { card_id: card.id, difficulty: card.review?.difficulty ?? MIN_DIFFICULTY }
}

function restoredPasses(cards: readonly Card[], results: readonly CardReviewResult[]): StudyPass[] {
  const passing = results.filter((result) => result.passed)
  const passed_ids = passing.map(({ card_id }) => card_id)
  const passed = new Set(passed_ids)

  return cards.filter(({ id }) => passed.has(id)).map(passOf)
}

export function useStudyRewards({ session_id, restored_into_summary }: StudyRewardsOptions) {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()

  const passes = shallowRef<StudyPass[]>([])
  const bonus = ref(0)

  const restored_earnings = useSessionEarningsQuery(() =>
    toValue(restored_into_summary) && isLive('session_rewards', false)
      ? toValue(session_id)
      : undefined
  )

  const live_earnings = computed<SessionEarnings>(() => ({
    base: Math.floor(passes.value.length / PASSES_PER_CLIP),
    bonus: bonus.value
  }))

  const earnings = computed<StudyEarnings | null>(() => {
    const session = toValue(restored_into_summary)
      ? restored_earnings.data.value
      : live_earnings.value
    const balance = rewards.balance

    if (!session || balance === undefined) return null

    return { ...session, balance }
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
    bonus.value = cappedBonus(passes.value)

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
