<script setup lang="ts">
import { computed } from 'vue'
import { FINISHES, type RewardFinish } from './finishes'

type RewardCardBackdropProps = {
  finish: RewardFinish
}

const { finish } = defineProps<RewardCardBackdropProps>()

defineSlots<{
  default?: () => unknown
}>()

const spec = computed(() => FINISHES[finish])
</script>

<template>
  <div
    data-testid="reward-card__backdrop"
    :data-finish="finish"
    class="reward-card-backdrop absolute inset-0"
  >
    <span
      data-testid="reward-card__base"
      class="pointer-events-none absolute inset-0 in-data-[render=webgl]:hidden [background:var(--card-face)]"
    />

    <span
      v-if="spec.hueShift"
      data-testid="reward-card__hue-shift"
      class="reward-card-backdrop__hue-shift pointer-events-none absolute inset-0 in-data-[render=webgl]:hidden [background:var(--card-face)]"
    />

    <span
      v-if="spec.overlay"
      data-testid="reward-card__overlay"
      class="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_20%,color-mix(in_oklab,var(--color-reward-spark)_70%,transparent)_45%,transparent_62%)] mix-blend-overlay in-data-[render=webgl]:hidden"
    />

    <div class="absolute inset-0">
      <slot />
    </div>

    <span
      v-if="spec.glide"
      data-testid="reward-card__glide"
      class="reward-card-backdrop__glide pointer-events-none absolute -top-[10%] -bottom-[10%] left-0 w-3/5 in-data-[render=webgl]:hidden"
    />
  </div>
</template>

<style scoped>
.reward-card-backdrop[data-finish='plain'] {
  --card-face: var(--reward-plain-paper);
}

.reward-card-backdrop[data-finish='foil'],
.reward-card-backdrop[data-finish='holo'] {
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

.reward-card-backdrop__glide {
  background: linear-gradient(
    105deg,
    transparent 20%,
    color-mix(in srgb, var(--color-reward-foil-highlight) 30%, transparent) 50%,
    transparent 80%
  );
  transform: translateX(-110%);
}

@media (prefers-reduced-motion: no-preference) {
  .reward-card-backdrop__glide {
    animation: reward-card-glide 5s ease-in-out 1.2s infinite;
  }

  .reward-card-backdrop__hue-shift {
    animation: reward-card-hue-shift 5s ease-in-out 1.2s infinite;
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
