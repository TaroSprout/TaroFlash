<script lang="ts">
export type { RewardFinish } from './finishes'
export { appearanceOf, type RewardAppearance } from './appearance'
</script>

<script setup lang="ts">
import { computed } from 'vue'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'
import RewardCardBackdrop from './backdrop.vue'
import RewardCardPanel from './panel.vue'
import RewardCardSparks from './sparks.vue'
import { FINISHES, cardPatternStyle, sheenDuration, type RewardFinish } from './finishes'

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

const spec = computed(() => FINISHES[finish])

const sheen_duration = computed(() => sheenDuration(finish))

const pattern_style = cardPatternStyle()
</script>

<template>
  <div
    role="img"
    :aria-label="label"
    :data-finish="finish"
    :data-front="front"
    :style="{ '--card-sheen-duration': sheen_duration }"
    class="reward-card relative block aspect-card w-(--cw) [--card-margin:calc(var(--cw)*0.13)] [--card-radius:clamp(14px,calc(var(--cw)*0.22),70px)]"
  >
    <ui-finish-layer
      data-testid="reward-card__face"
      :finish
      :sweep="front"
      class="reward-card__face size-full rotate-(--card-tilt) rounded-(--card-radius) shadow-(--card-shadow)"
    >
      <reward-card-backdrop :finish>
        <div
          data-testid="reward-card__pattern"
          class="pattern-mask size-full"
          :style="pattern_style"
        />
      </reward-card-backdrop>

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

      <template #fallback>
        <span
          data-testid="reward-card__sheen"
          class="reward-card__sheen pointer-events-none absolute inset-0"
        />
      </template>
    </ui-finish-layer>

    <reward-card-sparks v-if="spec.sparks" :variant="spec.sparks" :active="front" />
  </div>
</template>

<style scoped>
.reward-card {
  --finish-base: var(--reward-plain-paper);
  --finish-spark: var(--color-reward-spark);
  --finish-highlight: var(--color-reward-foil-highlight);
  --finish-sheen-0: color-mix(in oklab, var(--reward-plain-paper) 70%, var(--reward-plain-ink));
  --finish-sheen-1: color-mix(in oklab, var(--reward-plain-paper) 60%, var(--color-reward-spark));
  --finish-sheen-2: color-mix(in oklab, var(--reward-plain-paper) 30%, var(--color-reward-spark));
  --finish-sheen-3: color-mix(in oklab, var(--reward-plain-paper) 82%, var(--reward-plain-ink));
  --finish-iris-0: var(--reward-holo-sheen-0);
  --finish-iris-1: var(--reward-holo-sheen-1);
  --finish-iris-2: var(--reward-holo-sheen-2);
  --finish-iris-3: var(--reward-holo-sheen-3);
  --finish-iris-4: var(--reward-holo-sheen-4);
  --finish-sweep-delay: var(--card-reveal-delay, 0s);
}

.reward-card[data-finish='plain'] {
  --card-panel: var(--reward-plain-panel);
  --card-ink: var(--reward-plain-ink);
  --card-medal: var(--reward-plain-ink);
  --card-pattern-fill: var(--reward-plain-ink);
  --card-pattern-opacity: var(--reward-plain-pattern-opacity);
  --card-sheen: linear-gradient(
    115deg,
    transparent 34%,
    color-mix(in oklab, var(--color-reward-spark) 60%, transparent) 48%,
    transparent 62%
  );
}

.reward-card[data-finish='foil'] {
  --card-base: var(--reward-foil-base);
  --card-wash-0: var(--reward-foil-wash-0);
  --card-wash-1: var(--reward-foil-wash-1);
  --card-wash-2: var(--reward-foil-wash-2);
  --card-wash-3: var(--reward-foil-wash-3);
  --card-wash-4: var(--reward-foil-wash-4);
  --card-wash-5: var(--reward-foil-wash-5);
  --card-panel: var(--reward-foil-panel);
  --card-ink: var(--reward-foil-ink);
  --card-medal: var(--reward-foil-flame-on-dark);
  --card-pattern-fill: var(--reward-foil-pattern-fill);
  --card-pattern-opacity: var(--reward-foil-pattern-opacity);
  --card-sheen: linear-gradient(
    115deg,
    transparent 22%,
    color-mix(in srgb, var(--card-wash-0) 45%, transparent) 34%,
    color-mix(in srgb, var(--card-wash-1) 45%, transparent) 44%,
    color-mix(in srgb, var(--card-wash-2) 45%, transparent) 52%,
    color-mix(in srgb, var(--card-wash-3) 45%, transparent) 62%,
    transparent 78%
  );
}

.reward-card[data-finish='holo'] {
  --card-base: var(--reward-holo-base);
  --card-wash-0: var(--reward-holo-wash-0);
  --card-wash-1: var(--reward-holo-wash-1);
  --card-wash-2: var(--reward-holo-wash-2);
  --card-wash-3: var(--reward-holo-wash-3);
  --card-wash-4: var(--reward-holo-wash-4);
  --card-wash-5: var(--reward-holo-wash-5);
  --card-panel: var(--reward-holo-panel);
  --card-ink: var(--reward-holo-ink);
  --card-medal: var(--reward-holo-accent);
  --card-pattern-fill: var(--reward-holo-pattern-fill);
  --card-pattern-opacity: var(--reward-holo-pattern-opacity);
  --card-sheen: linear-gradient(
    115deg,
    transparent 22%,
    color-mix(in srgb, var(--reward-holo-sheen-0) 45%, transparent) 34%,
    color-mix(in srgb, var(--reward-holo-sheen-1) 45%, transparent) 42%,
    color-mix(in srgb, var(--reward-holo-sheen-2) 45%, transparent) 50%,
    color-mix(in srgb, var(--reward-holo-sheen-3) 45%, transparent) 58%,
    color-mix(in srgb, var(--reward-holo-sheen-4) 45%, transparent) 66%,
    transparent 78%
  );
}

.reward-card__face[data-render='webgl'] {
  --card-panel: var(--reward-plain-panel);
  --card-ink: var(--reward-plain-ink);
  --card-medal: var(--reward-plain-ink);
  --card-pattern-fill: var(--reward-plain-ink);
  --card-pattern-opacity: var(--reward-plain-pattern-opacity);
}

.reward-card__sheen {
  background: var(--card-sheen);
  transform: translateX(135%);
}

@media (prefers-reduced-motion: no-preference) {
  .reward-card[data-front='true'] .reward-card__sheen {
    animation: reward-card-sweep var(--card-sheen-duration) cubic-bezier(0.45, 0, 0.25, 1)
      var(--card-reveal-delay, 0s) 1 both;
  }
}

@keyframes reward-card-sweep {
  from {
    transform: translateX(-135%);
  }
  to {
    transform: translateX(135%);
  }
}
</style>
