<script lang="ts">
export type { RewardFinish } from './finishes'
export { appearanceOf, type RewardAppearance } from './appearance'
</script>

<script setup lang="ts">
import { computed } from 'vue'
import RewardCardPanel from './panel.vue'
import RewardCardSparks from './sparks.vue'
import { FINISHES, finishPatternStyle, type RewardFinish } from './finishes'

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

const pattern_style = computed(() => finishPatternStyle(finish))
</script>

<template>
  <div
    role="img"
    :aria-label="label"
    :data-finish="finish"
    :data-front="front"
    :style="{ '--card-sheen-duration': spec.sheenDuration }"
    class="reward-card relative block aspect-card w-(--cw) [--card-margin:calc(var(--cw)*0.13)] [--card-radius:clamp(14px,calc(var(--cw)*0.22),70px)]"
  >
    <div
      data-testid="reward-card__face"
      class="relative isolate size-full rotate-(--card-tilt) overflow-hidden rounded-(--card-radius) shadow-xs [background:var(--card-face)]"
    >
      <span
        v-if="spec.hueShift"
        data-testid="reward-card__hue-shift"
        class="reward-card__hue-shift pointer-events-none absolute inset-0 [background:var(--card-face)]"
      />

      <span
        v-if="spec.overlay"
        data-testid="reward-card__overlay"
        class="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_20%,color-mix(in_oklab,var(--color-reward-spark)_70%,transparent)_45%,transparent_62%)] mix-blend-overlay"
      />

      <div class="absolute inset-0">
        <div
          data-testid="reward-card__pattern"
          class="pattern-mask size-full"
          :style="pattern_style"
        />
      </div>

      <span
        v-if="spec.glide"
        data-testid="reward-card__glide"
        class="reward-card__glide pointer-events-none absolute -top-[10%] -bottom-[10%] left-0 w-3/5"
      />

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

      <span class="reward-card__sheen pointer-events-none absolute inset-0" />
    </div>

    <reward-card-sparks v-if="spec.sparks" :active="front" />
  </div>
</template>

<style scoped>
.reward-card[data-finish='plain'] {
  --card-face: var(--reward-plain-paper);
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

.reward-card[data-finish='foil'],
.reward-card[data-finish='holo'] {
  --card-face:
    linear-gradient(
      160deg,
      color-mix(in oklab, var(--color-reward-spark) 35%, transparent),
      transparent 55%
    ),
    conic-gradient(
      from 200deg at 42% 48%,
      var(--card-wash-0),
      var(--card-wash-1),
      var(--card-wash-2),
      var(--card-wash-3),
      var(--card-wash-4),
      var(--card-wash-5)
    ),
    var(--card-base);
}

.reward-card__glide {
  background: linear-gradient(
    105deg,
    transparent 20%,
    color-mix(in srgb, var(--color-reward-foil-highlight) 30%, transparent) 50%,
    transparent 80%
  );
  transform: translateX(-110%);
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

  .reward-card__glide {
    animation: reward-card-glide 5s ease-in-out 1.2s infinite;
  }

  .reward-card__hue-shift {
    animation: reward-card-hue-shift 5s ease-in-out 1.2s infinite;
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

@keyframes reward-card-glide {
  0% {
    transform: translateX(-110%);
  }
  65%,
  100% {
    transform: translateX(190%);
  }
}

@keyframes reward-card-hue-shift {
  0%,
  100% {
    filter: hue-rotate(0deg);
  }
  65% {
    filter: hue-rotate(22deg);
  }
}
</style>
