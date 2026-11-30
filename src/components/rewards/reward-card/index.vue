<script lang="ts">
export type { RewardFinish } from './finishes'
export { appearanceOf, type RewardAppearance } from './appearance'
</script>

<script setup lang="ts">
import { computed } from 'vue'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'
import RewardCardPanel from './panel.vue'
import RewardCardSparks from './sparks.vue'
import { SPARKS, cardPatternStyle, type RewardFinish } from './finishes'

type RewardCardProps = {
  finish: RewardFinish
  label: string
  front: boolean
}

const { finish, label, front } = defineProps<RewardCardProps>()

defineSlots<{
  medal?: () => unknown
  index?: () => unknown
}>()

const sparks = computed(() => SPARKS[finish])

const pattern_style = cardPatternStyle()
</script>

<template>
  <div
    role="img"
    :aria-label="label"
    :data-finish="finish"
    :data-front="front"
    class="reward-card relative block aspect-card w-(--cw) [--card-margin:calc(var(--cw)*0.13)] [--card-radius:clamp(14px,calc(var(--cw)*0.22),70px)]"
  >
    <ui-finish-layer
      data-testid="reward-card__face"
      :finish
      :sweep="front"
      class="reward-card__face size-full rotate-(--card-tilt) rounded-(--card-radius)"
    >
      <template #ground>
        <div
          data-testid="reward-card__pattern"
          class="pattern-mask size-full"
          :style="pattern_style"
        />
      </template>

      <reward-card-panel>
        <slot name="medal" />
      </reward-card-panel>

      <div
        data-testid="reward-card__index-top"
        class="absolute top-[calc(var(--cw)*0.181)] left-[calc(var(--cw)*0.869)] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[calc(var(--cw)*0.005)] text-(--card-ink)"
      >
        <slot name="index" />
      </div>

      <div
        data-testid="reward-card__index-bottom"
        class="absolute bottom-[calc(var(--cw)*0.181)] left-[calc(var(--cw)*0.131)] flex -translate-x-1/2 translate-y-1/2 rotate-180 flex-col items-center gap-[calc(var(--cw)*0.005)] text-(--card-ink)"
      >
        <slot name="index" />
      </div>
    </ui-finish-layer>

    <reward-card-sparks v-if="sparks" :variant="sparks" :active="front" />
  </div>
</template>

<style scoped>
.reward-card {
  --finish-spark: var(--color-reward-spark);
  --finish-highlight: var(--color-reward-foil-highlight);
  --finish-iris-0: var(--reward-holo-sheen-0);
  --finish-iris-1: var(--reward-holo-sheen-1);
  --finish-iris-2: var(--reward-holo-sheen-2);
  --finish-iris-3: var(--reward-holo-sheen-3);
  --finish-iris-4: var(--reward-holo-sheen-4);
  --finish-sweep-delay: var(--card-reveal-delay, 0s);
}

.reward-card__face {
  --card-shadow-x: calc(var(--card-shadow-depth, 0px) * (1 - var(--card-lean-x, 0)));
  --card-shadow-y: calc(var(--card-shadow-depth, 0px) * (1 - var(--card-lean-y, 0)));
  box-shadow: var(--card-shadow-x) var(--card-shadow-y) 0 0 var(--shadow-color);
}

.reward-card__face[data-tone='paper'] {
  --finish-base: var(--reward-plain-paper);
  --finish-sheen-0: color-mix(in oklab, var(--reward-plain-paper) 70%, var(--reward-plain-ink));
  --finish-sheen-1: color-mix(in oklab, var(--reward-plain-paper) 60%, var(--color-reward-spark));
  --finish-sheen-2: color-mix(in oklab, var(--reward-plain-paper) 30%, var(--color-reward-spark));
  --finish-sheen-3: color-mix(in oklab, var(--reward-plain-paper) 82%, var(--reward-plain-ink));
  --card-panel: var(--reward-plain-panel);
  --card-ink: var(--reward-plain-ink);
  --card-medal: var(--reward-plain-ink);
  --card-pattern-fill: var(--reward-plain-ink);
  --card-pattern-opacity: var(--reward-plain-pattern-opacity);
}

.reward-card__face[data-tone='foil'] {
  --finish-base: var(--reward-foil-base);
  --finish-wash-0: var(--reward-foil-wash-0);
  --finish-wash-1: var(--reward-foil-wash-1);
  --finish-wash-2: var(--reward-foil-wash-2);
  --finish-wash-3: var(--reward-foil-wash-3);
  --finish-wash-4: var(--reward-foil-wash-4);
  --finish-wash-5: var(--reward-foil-wash-5);
  --finish-sheen-0: var(--reward-foil-wash-0);
  --finish-sheen-1: var(--reward-foil-wash-1);
  --finish-sheen-2: var(--reward-foil-wash-2);
  --finish-sheen-3: var(--reward-foil-wash-3);
  --card-panel: var(--reward-foil-panel);
  --card-ink: var(--reward-foil-ink);
  --card-medal: var(--reward-foil-flame-on-dark);
  --card-pattern-fill: var(--reward-foil-pattern-fill);
  --card-pattern-opacity: var(--reward-foil-pattern-opacity);
}

.reward-card__face[data-tone='holo'] {
  --finish-base: var(--reward-holo-base);
  --finish-wash-0: var(--reward-holo-wash-0);
  --finish-wash-1: var(--reward-holo-wash-1);
  --finish-wash-2: var(--reward-holo-wash-2);
  --finish-wash-3: var(--reward-holo-wash-3);
  --finish-wash-4: var(--reward-holo-wash-4);
  --finish-wash-5: var(--reward-holo-wash-5);
  --card-panel: var(--reward-holo-panel);
  --card-ink: var(--reward-holo-ink);
  --card-medal: var(--reward-holo-accent);
  --card-pattern-fill: var(--reward-holo-pattern-fill);
  --card-pattern-opacity: var(--reward-holo-pattern-opacity);
}
</style>
