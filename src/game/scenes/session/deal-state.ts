import { computed, ref, type Ref } from 'vue'
import type { LiveRun } from '@/game/session/run'
import { useTrack } from '@/game/stage'
import { emitSfx } from '@/sfx/bus'
import { RISE_GRIP } from './deal-moves'
import type { HandTrack } from './hand-track'

type DealState = { live: Readonly<Ref<LiveRun>>; hand: HandTrack }

type DealSpot = 'above' | 'table' | 'played'

const RISE_STOPS = ['centre', 'raised']

export function useDealState({ live, hand }: DealState) {
  const is_drawn = ref(false)

  const rise = useTrack({
    stops: () => RISE_STOPS.map((stop) => `${stop}-${live.value.run.stage}`),
    grip: RISE_GRIP
  })

  const dealt = computed(() => live.value.run.dealt[0])
  const is_selected = computed(() => rise.selected_stop.value === 1)

  const spot = computed<DealSpot>(() => {
    if (live.value.session.phase !== 'dealt') return 'played'

    return is_drawn.value ? 'table' : 'above'
  })

  const can_play = computed(() => spot.value === 'table' && is_selected.value && hand.is_shut.value)

  const onTap = computed(() => {
    if (hand.is_open.value) return hand.close

    return is_selected.value ? undefined : select
  })

  function select() {
    emitSfx('ui.select')

    rise.settleOn(1)
  }

  function onDrawn() {
    is_drawn.value = true

    emitSfx('nav.page-forward')
  }

  return { dealt, spot, rise, is_selected, can_play, onTap, onDrawn }
}
