import { computed, ref, type Ref } from 'vue'
import { MEDIUM_CARD_SCALE } from '@/game/components/card-size'
import HandDivider from '@/game/components/hand-divider/index.vue'
import HandIcon from '@/game/components/hand-icon/index.vue'
import MinorArcanaCard from '@/game/components/minor-arcana-card/index.vue'
import MoonCard from '@/game/components/moon-card/index.vue'
import { unslottedOf, type LiveRun } from '@/game/session/run'
import type { Arrangement, StageObject, TableSpace } from '@/game/stage'
import { emitSfx } from '@/sfx/bus'
import { dividerPlacement, handCardPlacement, handIconPlacement } from './hand-spots'

type YourHandScene = {
  live: Readonly<Ref<LiveRun>>
  space: Readonly<Ref<TableSpace | null>>
}

export type YourHand = ReturnType<typeof useYourHandScene>

export function useYourHandScene({ live, space }: YourHandScene) {
  const is_raised = ref(false)
  const openings = ref(0)

  const is_dealt = computed(() => live.value.session.phase === 'dealt')
  const is_open = computed(() => is_dealt.value && is_raised.value)

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    return [handIcon(space.value), divider(space.value), ...handCards(space.value)]
  })

  function handIcon(table: TableSpace): StageObject {
    const is_shown = is_dealt.value && !is_open.value

    return {
      id: 'hand-icon',
      component: HandIcon,
      placement: handIconPlacement(table, { is_shown }),
      onTap: is_shown ? open : undefined
    }
  }

  function divider(table: TableSpace): StageObject {
    const placement = dividerPlacement(table, { is_open: is_open.value })

    return { id: 'hand-divider', component: HandDivider, placement }
  }

  function handCards(table: TableSpace): StageObject[] {
    const { run, session } = live.value
    const power_ups = unslottedOf(run, session.round.loadout)
    const count = power_ups.length + run.moons.length
    const placementAt = (index: number) =>
      handCardPlacement({ index, count, is_open: is_open.value }, table)

    const power_up_cards = power_ups.map(({ id, key }, index) => ({
      id: `power-up-${id}`,
      component: MinorArcanaCard,
      props: { power_up: key },
      placement: placementAt(index)
    }))

    const moon_cards = run.moons.map((moon, index) => ({
      id: `moon-${index}`,
      component: MoonCard,
      props: { moon },
      placement: { ...placementAt(power_ups.length + index), scale: MEDIUM_CARD_SCALE }
    }))

    return [...power_up_cards, ...moon_cards]
  }

  function open() {
    emitSfx('ui.select')
    is_raised.value = true
    openings.value += 1
  }

  function close() {
    is_raised.value = false
  }

  return { is_open, openings, close, arrangement }
}
