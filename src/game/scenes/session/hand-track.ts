import { computed, shallowRef, type Ref } from 'vue'
import type { LiveRun } from '@/game/session/run'
import { inSlots, useTrack, type Ride, type Row, type Track } from '@/game/stage'
import { OPENING_FEEL } from '@/game/swipe-feel'
import { emitSfx } from '@/sfx/bus'
import { HAND_RISE, type Look } from './hand-spots'

type HandTable = { live: Readonly<Ref<LiveRun>> }

type RideOptions = { across?: Track; is_fixed?: boolean }

export type HandTrack = ReturnType<typeof useHandTrack>

const STOPS = ['closed', 'open']
const STILL = ['still']
const SHUT_WITHIN_PX = 10
const HAND_GRIP = inSlots(OPENING_FEEL)

export function useHandTrack({ live }: HandTable) {
  const is_shut = shallowRef(true)

  const up = useTrack({ stops: () => STOPS, grip: HAND_GRIP, onChoose: soundOpening })
  const still = useTrack({ stops: () => STILL, grip: HAND_GRIP })

  const is_dealt = computed(() => live.value.session.phase === 'dealt')
  const is_open = computed(() => up.selected_stop.value === 1)

  up.follow(checkShut)

  function soundOpening() {
    if (is_open.value) emitSfx('ui.select')
  }

  function checkShut() {
    const lifted = up.at() * HAND_RISE

    is_shut.value = Math.abs(lifted) < SHUT_WITHIN_PX
  }

  function open() {
    up.settleOn(1)
  }

  function close() {
    up.settleOn(0)
  }

  function rideOf(look: Look, { across = still, is_fixed = false }: RideOptions = {}): Ride {
    const row: Row = {
      x: across,
      y: { track: up, span: HAND_RISE },
      isLocked: (axis) => axis === 'x' || is_fixed || !is_dealt.value,
      lookAt: (_, at) => look(at),
      reachAt: () => []
    }

    return { row, stop: 0 }
  }

  return { is_dealt, is_open, is_shut, open, close, rideOf }
}
