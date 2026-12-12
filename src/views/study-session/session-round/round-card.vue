<script setup lang="ts">
import { computed } from 'vue'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import RoundCardBack from './round-card-back.vue'
import RoundCardBoss from './round-card-boss.vue'
import RoundCardFace from './round-card-face.vue'
import { romanNumeral } from '@/utils/number'
import { useMotionStore } from '@/stores/motion'
import { emitSfx } from '@/sfx/bus'
import { flipEnter, flipLeave } from '@/utils/animations/flip'
import { RETURN_STRETCH } from '@/utils/animations/round-path-deal'
import { roundLookOf } from './round-look'
import type { RoundStop } from './round-path'
import type { StopMotion } from './round-return-path'

type RoundCardProps = {
  stop: RoundStop
  motion?: StopMotion
}

const { stop, motion = null } = defineProps<RoundCardProps>()

const emit = defineEmits<{
  (e: 'stamped'): void
  (e: 'revealed'): void
}>()

const motion_store = useMotionStore()

const look = computed(() => roundLookOf(stop.stage))
const numeral = computed(() => romanNumeral(stop.stage))
const finished = computed(() => stop.kind === 'finished')
const face = computed(() => (stop.kind === 'locked' ? 'back' : 'front'))
const tilt = computed(() => (look.value.kind === 'ordinary' ? look.value.tilt : 0))
const frame_style = computed(() => ({ rotate: `${tilt.value}deg` }))
const stamping = computed(() => motion === 'stamp')
const face_mode = computed(() => (flips() ? 'out-in' : 'default'))

function flips(): boolean {
  return motion === 'flip' && !motion_store.prefers_reduced_motion
}

function onFaceLeave(el: Element, done: () => void) {
  if (motion === 'flip') emitSfx('round.reveal')

  if (!flips()) return done()

  const flip = flipLeave(el, 'y', done)

  flip.timeScale(1 / RETURN_STRETCH)
}

function onFaceEnter(el: Element, done: () => void) {
  const revealed = () => {
    done()
    if (motion === 'flip') emit('revealed')
  }

  if (!flips()) return revealed()

  const flip = flipEnter(el, 'y', revealed)

  flip.timeScale(1 / RETURN_STRETCH)
}
</script>

<template>
  <ui-card-frame
    data-testid="round-card"
    :data-kind="stop.kind"
    :data-face="face"
    :data-look="look.kind"
    class="[--round-px:calc(100cqi/270)]"
    :style="frame_style"
  >
    <Transition :mode="face_mode" :css="false" @leave="onFaceLeave" @enter="onFaceEnter">
      <round-card-back v-if="face === 'back'" :boss="look.kind === 'boss'" />
      <round-card-boss
        v-else-if="look.kind === 'boss'"
        :boss="look.boss"
        :name="look.name"
        :numeral="numeral"
        :finished="finished"
        :stamping="stamping"
        @stamped="emit('stamped')"
      />
      <round-card-face
        v-else
        :look="look"
        :numeral="numeral"
        :finished="finished"
        :stamping="stamping"
        @stamped="emit('stamped')"
      />
    </Transition>
  </ui-card-frame>
</template>
