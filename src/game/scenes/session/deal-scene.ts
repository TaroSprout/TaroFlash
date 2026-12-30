import { computed, ref, shallowRef, type Ref } from 'vue'
import AnimalCard from '@/game/components/animal-card/index.vue'
import type { SessionInput } from '@/game/session/machine'
import type { LiveRun, RoundCard } from '@/game/session/run'
import { centreSpot, type Arrangement, type StageObject, type TableSpace } from '@/game/stage'
import type { SceneAction, SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import { emitSfx } from '@/sfx/bus'
import { dealLine } from './deal-line'
import { dealJourneyTo } from './deal-moves'
import { dealPlacementOf, playSpot, type DealSpot } from './deal-spots'

export type DealScene = {
  live: Readonly<Ref<LiveRun>>
  send: (input: SessionInput) => void
  space: Readonly<Ref<TableSpace | null>>
}

const ABOVE_FLASHCARDS = 1

export function useDealScene({ live, send, space }: DealScene) {
  const is_drawn = ref(false)
  const selected = shallowRef<RoundCard | null>(null)

  const dealt = computed(() => live.value.run.dealt[0])
  const options = computed(() => ({ has_loadout: live.value.session.round.loadout.length > 0 }))

  const spot = computed<DealSpot>(() => {
    if (live.value.session.phase !== 'dealt') return 'played'
    if (!is_drawn.value) return 'above'

    return selected.value === dealt.value ? 'raised' : 'centre'
  })

  const arrangement = computed<Arrangement>(() => (space.value ? [animalCard(space.value)] : []))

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

  function animalCard(table: TableSpace): StageObject {
    const placement = dealPlacementOf(spot.value, table, options.value)
    const is_raised = spot.value === 'raised' || spot.value === 'played'

    return {
      id: `round-card-${live.value.run.stage}`,
      component: AnimalCard,
      props: { animal: dealt.value.animal, is_raised },
      placement: { ...placement, depth: ABOVE_FLASHCARDS },
      journey: dealJourneyTo(spot.value),
      onTap: spot.value === 'centre' ? select : undefined
    }
  }

  function select() {
    emitSfx('ui.select')
    selected.value = dealt.value
  }

  return { arrangement, action, line, onDrawn: () => (is_drawn.value = true) }
}
