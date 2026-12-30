import { computed } from 'vue'
import type { Scene } from '@/game/use-game'
import { useDealScene, type DealScene } from './deal-scene'
import { pileCovers, type CoveredCard } from './pile'
import { useScoreScene, type ScoreScene } from './score-scene'
import { useStudyScene } from './study-scene'

type SessionTable = DealScene & ScoreScene & { cards: readonly CoveredCard[] }

export function useSessionScene(table: SessionTable): Scene {
  const { session, cards, space } = table

  const score = useScoreScene(table)
  const studied = useStudyScene({ ...table, send: score.send })
  const dealt = useDealScene(table)

  const pile = computed(() => (space.value ? pileCovers(session.value, cards, space.value) : []))

  const arrangement = computed(() => [
    ...score.arrangement.value,
    ...studied.value,
    ...pile.value,
    ...dealt.arrangement.value
  ])

  return { ...dealt, arrangement }
}
