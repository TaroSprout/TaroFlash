import { computed, type Ref } from 'vue'
import AnimalCard from '@/game/components/animal-card/index.vue'
import { MEDIUM_CARD_SCALE } from '@/game/components/card-size'
import type { SessionInput } from '@/game/session/machine'
import type { LiveRun } from '@/game/session/run'
import { centreSpot, type Arrangement, type StageObject, type TableSpace } from '@/game/stage'
import type { SceneAction, SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import { cornerOf } from './corner-spots'
import { dealLine } from './deal-line'
import { dealJourneyTo, pileJourneyTo } from './deal-moves'
import { dealPlacementOf, playSpot, type DealSpot } from './deal-spots'
import { useDealState } from './deal-state'
import { PILE_SIZE, pilePlacement } from './pile'
import type { YourHand } from './your-hand-scene'

export type DealScene = {
  live: Readonly<Ref<LiveRun>>
  send: (input: SessionInput) => void
  space: Readonly<Ref<TableSpace | null>>
  hand: YourHand
}

const ABOVE_FLASHCARDS = 1

export function useDealScene({ live, send, space, hand }: DealScene) {
  const { dealt, spot, is_after_hand, select, onDrawn } = useDealState({ live, hand })
  const taps: Partial<Record<DealSpot, () => void>> = { centre: select, hand: hand.close }

  const options = computed(() => ({ has_loadout: live.value.session.round.loadout.length > 0 }))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []
    if (spot.value === 'played') return playedCard(space.value)

    return [animalCard(spot.value, space.value)]
  })

  const action = computed<SceneAction | null>(() => {
    if (!space.value || spot.value !== 'raised') return null

    return {
      label: t('deal-scene.play-button'),
      spot: playSpot(space.value, options.value),
      onPress: () => send({ type: 'start' })
    }
  })

  const line = computed<SceneLine | null>(() => {
    if (!space.value || spot.value !== 'raised') return null

    const { target } = live.value.session.round
    const { x } = centreSpot(space.value, options.value)

    return dealLine(dealt.value.animal, target, x)
  })

  function animalCard(at: DealSpot, table: TableSpace): StageObject {
    const placement = dealPlacementOf(at, table, options.value)
    const above_loadout = ABOVE_FLASHCARDS + live.value.session.round.loadout.length
    const depth = at === 'hand' ? above_loadout : ABOVE_FLASHCARDS

    return {
      ...roundCard(at === 'raised'),
      placement: { ...placement, depth },
      journey: dealJourneyTo(at, { is_after_hand: is_after_hand.value }),
      onTap: taps[at]
    }
  }

  function playedCard(table: TableSpace): Arrangement {
    const slot = live.value.session.round.history.length

    if (slot >= PILE_SIZE) return []

    const placement = { ...pilePlacement(slot, cornerOf(table).x), scale: MEDIUM_CARD_SCALE }

    return [{ ...roundCard(false), placement, journey: pileJourneyTo(slot) }]
  }

  function roundCard(is_raised: boolean) {
    const props = { animal: dealt.value.animal, is_raised }

    return { id: `round-card-${live.value.run.stage}`, component: AnimalCard, props }
  }

  return { arrangement, action, line, onDrawn }
}
