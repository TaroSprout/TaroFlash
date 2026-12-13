<script setup lang="ts">
import { computed } from 'vue'
import SessionHeaderScore from './session-header-score.vue'
import SessionHeaderTitle from './session-header-title.vue'
import SessionHeaderPayoutScore from './session-header-payout-score.vue'
import { payoutResultOf } from './session-payout/payout'
import { useMotionStore } from '@/stores/motion'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { chrome, view } = useStudySessionContext()
const { screen } = chrome
const { session_score, round_outcome, payout_beat } = view
const { swap } = useSessionHeaderSwap()
const motion = useMotionStore()

const center = computed(() => screen.value.header.center)
const payout_result = computed(() => payoutResultOf(round_outcome.value, session_score.value))
const payout_dealt = computed(() => payout_beat.value === 'rest' || motion.prefers_reduced_motion)
</script>

<template>
  <div
    data-testid="session-header__center-swap"
    class="grid min-w-0 grid-cols-[minmax(0,--spacing(110))] justify-items-center"
  >
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <session-header-score v-if="center === 'score'" key="score" class="[grid-area:1/1]" />
      <session-header-payout-score
        v-else-if="center === 'payout-score'"
        key="payout-score"
        class="[grid-area:1/1]"
        :result="payout_result"
        :is_dealt="payout_dealt"
      />
      <session-header-title v-else key="title" class="[grid-area:1/1]" />
    </Transition>
  </div>
</template>
