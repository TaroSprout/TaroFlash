import { computed, type Ref } from 'vue'
import AnimalCard from '@/game/components/animal-card/index.vue'
import { MEDIUM_CARD_SCALE } from '@/game/components/card-size'
import type { SessionInput } from '@/game/session/machine'
import type { LiveRun } from '@/game/session/run'
import {
  centreSpot,
  type Arrangement,
  type Ride,
  type StageObject,
  type TableSpace
} from '@/game/stage'
import type { SceneAction, SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import { cornerOf } from './corner-spots'
import { dealLine } from './deal-line'
import { pileJourneyTo } from './deal-moves'
import { aboveTable, dealtLook, playSpot } from './deal-spots'
import { useDealState } from './deal-state'
import type { HandTrack } from './hand-track'
import { PILE_SIZE, pilePlacement } from './pile'

export type Deal = {
  live: Readonly<Ref<LiveRun>>
  send: (input: SessionInput) => void
  space: Readonly<Ref<TableSpace | null>>
  hand: HandTrack
}

const ABOVE_FLASHCARDS = 1

export function useDeal({ live, send, space, hand }: Deal) {
  const state = useDealState({ live, hand })
  const { dealt, spot, rise, is_selected, can_play, onTap, onDrawn } = state

  const has_loadout = computed(() => live.value.session.round.loadout.length > 0)
  const options = computed(() => ({ has_loadout: has_loadout.value }))
  const ride = computed(() => space.value && rideOn(space.value))
  const row = computed(() => (spot.value === 'table' && ride.value ? ride.value.row : null))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []
    if (spot.value === 'played') return playedCard(space.value)
    if (spot.value === 'above' || !ride.value) return [waitingCard(space.value)]

    return [dealtCard(ride.value)]
  })

  const action = computed<SceneAction | null>(() => {
    if (!space.value || !can_play.value) return null

    return {
      label: t('session-deal.play-button'),
      spot: playSpot(space.value, options.value),
      onPress: () => send({ type: 'start' })
    }
  })

  const line = computed<SceneLine | null>(() => {
    if (!space.value || !can_play.value) return null

    const { target } = live.value.session.round
    const { x } = centreSpot(space.value, options.value)

    return dealLine(dealt.value.animal, target, x)
  })

  function rideOn(table: TableSpace): Ride {
    const look = dealtLook(table, options.value)

    return hand.rideOf(look, { across: rise })
  }

  function waitingCard(table: TableSpace): StageObject {
    const placement = { ...aboveTable(table, options.value), depth: ABOVE_FLASHCARDS }

    return { ...roundCard(false), placement }
  }

  function dealtCard(on: Ride): StageObject {
    const is_open = hand.is_open.value
    const above_loadout = ABOVE_FLASHCARDS + live.value.session.round.loadout.length
    const depth = is_open ? above_loadout : ABOVE_FLASHCARDS

    return {
      ...roundCard(is_selected.value && !is_open),
      ride: on,
      depth,
      onTap: onTap.value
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

  return { arrangement, row, action, line, onDrawn }
}
