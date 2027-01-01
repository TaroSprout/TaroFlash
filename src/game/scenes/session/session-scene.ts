import { computed } from 'vue'
import type { Scene } from '@/game/use-game'
import { useDealScene, type DealScene } from './deal-scene'
import { useEnding, type Ending } from './ending'
import { pileCovers, type CoveredCard } from './pile'
import { useScoreScene, type ScoreScene } from './score-scene'
import { useStudyScene } from './study-scene'
import { useYourHandScene } from './your-hand-scene'

type SessionTable = Omit<DealScene, 'hand'> &
  ScoreScene &
  Pick<Ending, 'onFinish'> & { cards: readonly CoveredCard[] }

export function useSessionScene(table: SessionTable): Scene {
  const { session, cards, space } = table

  const hand = useYourHandScene(table)
  const score = useScoreScene(table)
  const studied = useStudyScene({ ...table, send: score.send, is_hand_open: hand.is_open })
  const dealt = useDealScene({ ...table, hand })
  const ending = useEnding(table)

  const pile = computed(() => (space.value ? pileCovers(session.value, cards, space.value) : []))

  const arrangement = computed(() => [
    ...score.arrangement.value,
    ...studied.arrangement.value,
    ...pile.value,
    ...hand.arrangement.value,
    ...dealt.arrangement.value
  ])

  const action = computed(() => dealt.action.value ?? ending.action.value)
  const line = computed(() => dealt.line.value ?? ending.line.value)

  return { arrangement, action, line, action_set: studied.action_set, onDrawn: dealt.onDrawn }
}
