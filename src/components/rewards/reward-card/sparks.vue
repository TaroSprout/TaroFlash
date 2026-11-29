<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'

type RewardCardSparksProps = {
  active: boolean
}

const { active } = defineProps<RewardCardSparksProps>()

const SPARKS = [
  { place: '-top-[calc(var(--cw)*0.06)] right-[calc(var(--cw)*0.05)]', size: 0.13, delay: 0.5 },
  { place: 'top-[48%] -right-[calc(var(--cw)*0.055)]', size: 0.085, delay: 0.75 },
  { place: 'bottom-[calc(var(--cw)*0.02)] -left-[calc(var(--cw)*0.05)]', size: 0.1, delay: 1 }
]

function sparkStyle({ size, delay }: (typeof SPARKS)[number]) {
  return {
    width: `calc(var(--cw) * ${size})`,
    height: `calc(var(--cw) * ${size})`,
    '--spark-delay': `${delay}s`
  }
}
</script>

<template>
  <div
    data-testid="reward-card__sparks"
    :data-active="active"
    class="reward-card-sparks pointer-events-none absolute inset-0"
  >
    <ui-icon
      v-for="(spark, index) in SPARKS"
      :key="index"
      src="spark"
      data-testid="reward-card__spark"
      :class="['reward-card-sparks__spark absolute text-(--color-reward-spark)', spark.place]"
      :style="sparkStyle(spark)"
    />
  </div>
</template>

<style scoped>
.reward-card-sparks__spark {
  opacity: 0;
  transform: scale(0.3);
  filter: drop-shadow(
      0 0 calc(var(--cw) * 0.012) color-mix(in oklab, var(--color-reward-spark) 90%, transparent)
    )
    drop-shadow(
      0 0 calc(var(--cw) * 0.03) color-mix(in oklab, var(--color-reward-spark) 70%, transparent)
    );
}

@media (prefers-reduced-motion: no-preference) {
  .reward-card-sparks[data-active='true'] .reward-card-sparks__spark {
    animation:
      reward-card-sparks-pop 0.5s ease-out var(--spark-delay) 1 both,
      reward-card-sparks-glint 2.4s ease-in-out calc(var(--spark-delay) + 0.5s) infinite;
  }
}

@media (prefers-reduced-motion: reduce) {
  .reward-card-sparks[data-active='true'] .reward-card-sparks__spark {
    opacity: 1;
    transform: none;
  }
}

@keyframes reward-card-sparks-pop {
  from {
    opacity: 0;
    transform: scale(0.2) rotate(-40deg);
  }
  to {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

@keyframes reward-card-sparks-glint {
  0%,
  100% {
    transform: scale(1) rotate(0deg);
  }
  50% {
    transform: scale(0.78) rotate(20deg);
  }
}
</style>
