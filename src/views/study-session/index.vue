<script setup lang="ts">
import SessionStudying from './session-studying/index.vue'
import SessionRound from './session-round/index.vue'
import { REWARD_FINISHES } from '@/components/rewards'
import SessionPayout from './session-payout/index.vue'
import { useFinishWarmup } from '@/components/ui-kit/finish-layer'
import SessionHeader from './session-header.vue'
import SessionToolbar from './session-toolbar.vue'
import SessionHandLeft from './session-hand-left.vue'
import { computed } from 'vue'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardToolbar } from '@/components/layout-kit/dialog-card'
import { provideStudySessionController } from './composables/session-controller'
import { useSessionPaneSwap } from './composables/session-pane-swap'
import { useSessionPayoutSwap } from './composables/session-payout-swap'
import type { SessionIntent } from './machine/study-events'
import { useLayerContext } from '@/overlay'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

const { deck_ids } = defineProps<{
  deck_ids: string[]
}>()

const { close, onCloseRequest } = useLayerContext()
useFinishWarmup(REWARD_FINISHES)

const { context } = provideStudySessionController({
  deck_ids,
  onClosed: close
})
const { view, dispatch } = context
const { round_outcome, payout_beat, hand_left } = view
const { screen } = context.chrome
const pane_swap = useSessionPaneSwap(context)
const payout_swap = useSessionPayoutSwap(context)

const studying_key = computed(() => (screen.value.name === 'resuming' ? 'resuming' : 'studying'))

const payout_bonuses = computed(() => round_outcome.value?.bonuses ?? [])
const payout_drops = computed(() => round_outcome.value?.loot ?? [])

const hand_left_shown = computed(() => screen.value.pane === 'studying')
const toolbar_hidden = computed(() => screen.value.toolbar === 'none')

onCloseRequest(() => {
  intend({ kind: 'dismiss' })
  return false
})

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}
</script>

<template>
  <dialog-card
    data-testid="study-session"
    class="bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)"
  >
    <session-header />

    <div
      data-testid="study-session__outlet"
      class="relative w-full h-full"
      :class="{ 'full-width': screen.full_width }"
    >
      <Transition
        :css="false"
        @before-enter="pane_swap.onBeforeEnter"
        @enter="pane_swap.onEnter"
        @leave="pane_swap.onLeave"
      >
        <session-round v-if="screen.pane === 'round'" key="round" />
        <session-studying v-else-if="screen.pane === 'studying'" :key="studying_key" />
      </Transition>
    </div>

    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <dialog-card-toolbar v-show="!toolbar_hidden" :inert="toolbar_hidden">
        <session-toolbar />
      </dialog-card-toolbar>
    </Transition>

    <template #corner>
      <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
        <session-hand-left
          v-if="hand_left_shown && hand_left"
          :left="hand_left.left"
          :size="hand_left.size"
        />
      </Transition>
    </template>

    <div
      data-testid="study-session__payout-stage"
      class="pointer-events-none relative row-end-[-1]"
    >
      <Transition :css="false" @enter="payout_swap.onEnter" @leave="payout_swap.onLeave">
        <session-payout
          v-if="screen.pane === 'payout'"
          key="payout"
          class="pointer-events-auto absolute inset-0"
          :bonuses="payout_bonuses"
          :drops="payout_drops"
          :beat="payout_beat"
          @dealt="dispatch({ type: 'payout-dealt' })"
          @cash-out="intend({ kind: 'cash-out' })"
        />
      </Transition>
    </div>
  </dialog-card>
</template>
