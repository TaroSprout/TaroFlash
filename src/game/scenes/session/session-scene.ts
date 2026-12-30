import { computed } from 'vue'
import type { Scene } from '@/game/use-game'
import { useDealScene, type DealScene } from './deal-scene'
import { pileCovers, type CoveredCard } from './pile'
import { useStudyScene, type StudyScene } from './study-scene'

type SessionTable = DealScene & Omit<StudyScene, 'cards'> & { cards: readonly CoveredCard[] }

export function useSessionScene(table: SessionTable): Scene {
  const { session, cards, space } = table

  const studied = useStudyScene(table)
  const dealt = useDealScene(table)

  const pile = computed(() => (space.value ? pileCovers(session.value, cards, space.value) : []))

  const arrangement = computed(() => [...studied.value, ...pile.value, ...dealt.arrangement.value])

  return { ...dealt, arrangement }
}
