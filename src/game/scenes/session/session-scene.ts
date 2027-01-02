import { computed } from 'vue'
import type { Scene } from '@/game/use-game'
import { useDeal, type Deal } from './deal'
import { useEnding, type Ending } from './ending'
import { useHandTrack } from './hand-track'
import { pileCovers, type CoveredCard } from './pile'
import { useScore, type Score } from './score'
import { useStudy } from './study'
import { useYourHand } from './your-hand'

type SessionTable = Omit<Deal, 'hand'> &
  Score &
  Pick<Ending, 'onFinish'> & { cards: readonly CoveredCard[] }

export function useSessionScene(table: SessionTable): Scene {
  const { session, cards, space } = table

  const hand = useHandTrack(table)
  const your_hand = useYourHand({ ...table, hand })
  const score = useScore(table)
  const studied = useStudy({ ...table, send: score.send, hand })
  const dealt = useDeal({ ...table, hand })
  const ending = useEnding(table)

  const pile = computed(() => (space.value ? pileCovers(session.value, cards, space.value) : []))

  const arrangement = computed(() => [
    ...score.arrangement.value,
    ...studied.arrangement.value,
    ...pile.value,
    ...your_hand.arrangement.value,
    ...dealt.arrangement.value
  ])

  const action = computed(() => dealt.action.value ?? ending.action.value)
  const line = computed(() => dealt.line.value ?? ending.line.value)

  const { row, onDrawn } = dealt

  return { arrangement, row, action, line, action_set: studied.action_set, onDrawn }
}
