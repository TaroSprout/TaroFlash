import { computed, ref, shallowRef, type Ref } from 'vue'
import type { LiveRun, RoundCard } from '@/game/session/run'
import { emitSfx } from '@/sfx/bus'
import type { DealSpot } from './deal-spots'
import type { YourHand } from './your-hand-scene'

type DealState = {
  live: Readonly<Ref<LiveRun>>
  hand: Pick<YourHand, 'is_open' | 'openings'>
}

export function useDealState({ live, hand }: DealState) {
  const is_drawn = ref(false)
  const selected = shallowRef<RoundCard | null>(null)
  const openings_at_last_move = ref(0)

  const dealt = computed(() => live.value.run.dealt[0])
  const is_after_hand = computed(() => hand.openings.value > openings_at_last_move.value)

  const spot = computed<DealSpot | 'played'>(() => {
    if (live.value.session.phase !== 'dealt') return 'played'
    if (!is_drawn.value) return 'above'
    if (hand.is_open.value) return 'hand'

    return selected.value === dealt.value ? 'raised' : 'centre'
  })

  function select() {
    emitSfx('ui.select')
    selected.value = dealt.value
    openings_at_last_move.value = hand.openings.value
  }

  function onDrawn() {
    is_drawn.value = true
  }

  return { dealt, spot, is_after_hand, select, onDrawn }
}
