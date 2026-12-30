import { computed, ref, shallowRef, type Ref } from 'vue'
import AnimalCard from '@/game/components/animal-card/index.vue'
import { LARGE_CARD, MEDIUM_CARD } from '@/game/components/card-size'
import type { SessionInput } from '@/game/session/machine'
import type { LiveRun, RoundCard } from '@/game/session/run'
import { centreSpot, type Arrangement, type StageObject, type TableSpace } from '@/game/stage'
import type { SceneAction, SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import { emitSfx } from '@/sfx/bus'
import { cornerOf } from './corner-spots'
import { dealLine } from './deal-line'
import { dealJourneyTo, pileJourneyTo } from './deal-moves'
import { dealPlacementOf, playSpot, type DealSpot } from './deal-spots'
import { PILE_SIZE, pilePlacement } from './pile'

export type DealScene = {
  live: Readonly<Ref<LiveRun>>
  send: (input: SessionInput) => void
  space: Readonly<Ref<TableSpace | null>>
}

const ABOVE_FLASHCARDS = 1
const MEDIUM_SCALE = MEDIUM_CARD.width / LARGE_CARD.width

export function useDealScene({ live, send, space }: DealScene) {
  const is_drawn = ref(false)
  const selected = shallowRef<RoundCard | null>(null)

  const dealt = computed(() => live.value.run.dealt[0])
  const options = computed(() => ({ has_loadout: live.value.session.round.loadout.length > 0 }))

  const spot = computed<DealSpot | 'played'>(() => {
    if (live.value.session.phase !== 'dealt') return 'played'
    if (!is_drawn.value) return 'above'

    return selected.value === dealt.value ? 'raised' : 'centre'
  })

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

    return {
      ...roundCard(at === 'raised'),
      placement: { ...placement, depth: ABOVE_FLASHCARDS },
      journey: dealJourneyTo(at),
      onTap: at === 'centre' ? select : undefined
    }
  }

  function playedCard(table: TableSpace): Arrangement {
    const slot = live.value.session.round.history.length

    if (slot >= PILE_SIZE) return []

    const placement = { ...pilePlacement(slot, cornerOf(table).x), scale: MEDIUM_SCALE }

    return [{ ...roundCard(false), placement, journey: pileJourneyTo(slot) }]
  }

  function roundCard(is_raised: boolean) {
    const props = { animal: dealt.value.animal, is_raised }

    return { id: `round-card-${live.value.run.stage}`, component: AnimalCard, props }
  }

  function select() {
    emitSfx('ui.select')
    selected.value = dealt.value
  }

  return { arrangement, action, line, onDrawn: () => (is_drawn.value = true) }
}
