<script setup lang="ts">
import { computed } from 'vue'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import RoundCardBack from './round-card-back.vue'
import RoundCardBoss from './round-card-boss.vue'
import RoundCardFace from './round-card-face.vue'
import { romanNumeral } from '@/utils/number'
import { roundLookOf } from './round-look'
import type { RoundStop } from './round-path'

type RoundCardProps = {
  stop: RoundStop
}

const { stop } = defineProps<RoundCardProps>()

const look = computed(() => roundLookOf(stop.stage))
const numeral = computed(() => romanNumeral(stop.stage))
const finished = computed(() => stop.kind === 'finished')
const face = computed(() => (stop.kind === 'locked' ? 'back' : 'front'))
const tilt = computed(() => (look.value.kind === 'ordinary' ? look.value.tilt : 0))
const frame_style = computed(() => ({ rotate: `${tilt.value}deg` }))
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
    <round-card-back v-if="face === 'back'" :boss="look.kind === 'boss'" />
    <round-card-boss
      v-else-if="look.kind === 'boss'"
      :boss="look.boss"
      :name="look.name"
      :numeral="numeral"
      :finished="finished"
    />
    <round-card-face v-else :look="look" :numeral="numeral" :finished="finished" />
  </ui-card-frame>
</template>
