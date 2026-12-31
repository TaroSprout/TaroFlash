import { computed } from 'vue'
import type { Scene } from '@/game/use-game'
import { useDealScene, type DealScene } from './deal-scene'
import { pileCovers, type CoveredCard } from './pile'
import { useScoreScene, type ScoreScene } from './score-scene'
import { useStudyScene } from './study-scene'
import { useYourHandScene } from './your-hand-scene'

type SessionTable = Omit<DealScene, 'hand'> & ScoreScene & { cards: readonly CoveredCard[] }

export function useSessionScene(table: SessionTable): Scene {
  const { session, cards, space } = table

  const hand = useYourHandScene(table)
  const score = useScoreScene(table)
  const studied = useStudyScene({ ...table, send: score.send, is_hand_open: hand.is_open })
  const dealt = useDealScene({ ...table, hand })

  const pile = computed(() => (space.value ? pileCovers(session.value, cards, space.value) : []))

  const arrangement = computed(() => [
    ...score.arrangement.value,
    ...studied.value,
    ...pile.value,
    ...hand.arrangement.value,
    ...dealt.arrangement.value
  ])

  return { ...dealt, arrangement }
}
