import { computed, type Ref } from 'vue'
import { MEDIUM_CARD_SCALE } from '@/game/components/card-size'
import HandDivider from '@/game/components/hand-divider/index.vue'
import HandIcon from '@/game/components/hand-icon/index.vue'
import MinorArcanaCard from '@/game/components/minor-arcana-card/index.vue'
import MoonCard from '@/game/components/moon-card/index.vue'
import { unslottedOf, type LiveRun } from '@/game/session/run'
import type { Arrangement, Ride, StageObject, TableSpace } from '@/game/stage'
import { dividerLook, HAND_DEPTH, handCardLook, handIconLook } from './hand-spots'
import type { HandTrack } from './hand-track'

type YourHandTable = {
  live: Readonly<Ref<LiveRun>>
  space: Readonly<Ref<TableSpace | null>>
  hand: HandTrack
}

export function useYourHand({ live, space, hand }: YourHandTable) {
  const unslotted = computed(() => unslottedOf(live.value.run, live.value.session.round.loadout))
  const power_up_count = computed(() => unslotted.value.length)
  const moon_count = computed(() => live.value.run.moons.length)

  const rides = computed(() => space.value && ridesOn(space.value))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value || !rides.value) return []

    const { icon, divider, cards } = rides.value

    return [
      handIcon(icon),
      { id: 'hand-divider', component: HandDivider, ride: divider, depth: HAND_DEPTH },
      ...handCards(cards)
    ]
  })

  function ridesOn(table: TableSpace) {
    const icon_look = handIconLook(table)
    const divider_look = dividerLook(table)
    const count = power_up_count.value + moon_count.value
    const cards = Array.from({ length: count }, (_, index) => cardRide(index, count, table))

    return {
      icon: hand.rideOf(icon_look),
      divider: hand.rideOf(divider_look, { is_fixed: true }),
      cards
    }
  }

  function cardRide(index: number, count: number, table: TableSpace): Ride {
    const scale = index < power_up_count.value ? 1 : MEDIUM_CARD_SCALE
    const look = handCardLook({ index, count }, table)

    return hand.rideOf((at) => ({ ...look(at), scale }), { is_fixed: true })
  }

  function handIcon(ride: Ride): StageObject {
    const icon = { id: 'hand-icon', component: HandIcon }
    const away = ride.row.lookAt(0, { x: 0, y: 1 })

    if (!hand.is_dealt.value) return { ...icon, placement: { ...away, depth: HAND_DEPTH } }

    return { ...icon, ride, depth: HAND_DEPTH, onTap: hand.is_open.value ? undefined : hand.open }
  }

  function handCards(card_rides: Ride[]): StageObject[] {
    const power_up_cards = unslotted.value.map(({ id, key }) => ({
      id: `power-up-${id}`,
      component: MinorArcanaCard,
      props: { power_up: key }
    }))

    const moon_cards = live.value.run.moons.map((moon, index) => ({
      id: `moon-${index}`,
      component: MoonCard,
      props: { moon }
    }))

    return [...power_up_cards, ...moon_cards].map((card, index) => ({
      ...card,
      ride: card_rides[index],
      depth: HAND_DEPTH + index
    }))
  }

  return { arrangement }
}
