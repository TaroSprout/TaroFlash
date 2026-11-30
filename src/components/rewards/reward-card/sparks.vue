<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import spark_url from '@/assets/icons/spark.svg?url'
import type { RewardSparks } from './finishes'

type RewardCardSparksProps = {
  variant: RewardSparks
  active: boolean
}

type Spark = { place: string; size: number; delay: number }

const { variant, active } = defineProps<RewardCardSparksProps>()

const LAYOUTS: Record<RewardSparks, Spark[]> = {
  white: [
    { place: '-top-[calc(var(--cw)*0.06)] right-[calc(var(--cw)*0.05)]', size: 0.13, delay: 0.5 },
    { place: 'top-[48%] -right-[calc(var(--cw)*0.055)]', size: 0.085, delay: 0.75 },
    { place: 'bottom-[calc(var(--cw)*0.02)] -left-[calc(var(--cw)*0.05)]', size: 0.1, delay: 1 }
  ],
  rainbow: [
    { place: '-top-[calc(var(--cw)*0.06)] left-[calc(var(--cw)*0.05)]', size: 0.13, delay: 0.5 },
    { place: '-top-[calc(var(--cw)*0.075)] left-[calc(var(--cw)*0.21)]', size: 0.055, delay: 0.65 },
    { place: 'top-[52%] -left-[calc(var(--cw)*0.055)]', size: 0.085, delay: 0.75 },
    { place: 'bottom-[calc(var(--cw)*0.02)] -right-[calc(var(--cw)*0.05)]', size: 0.1, delay: 1 }
  ]
}

const sparks = computed(() => LAYOUTS[variant])

function sparkStyle({ size, delay }: Spark) {
  return {
    width: `calc(var(--cw) * ${size})`,
    height: `calc(var(--cw) * ${size})`,
    '--spark-delay': `${delay}s`,
    '--spark-mask': `url("${spark_url}")`
  }
}
</script>

<template>
  <div
    data-testid="reward-card__sparks"
    :data-active="active"
    class="reward-card-sparks pointer-events-none absolute inset-0"
  >
    <template v-if="variant === 'white'">
      <ui-icon
        v-for="(spark, index) in sparks"
        :key="index"
        src="spark"
        data-testid="reward-card__spark"
        :class="['reward-card-sparks__spark absolute text-(--color-reward-spark)', spark.place]"
        :style="sparkStyle(spark)"
      />
    </template>

    <template v-else>
      <span
        v-for="(spark, index) in sparks"
        :key="index"
        data-testid="reward-card__spark"
        :class="[
          'reward-card-sparks__spark reward-card-sparks__spark--rainbow absolute',
          spark.place
        ]"
        :style="sparkStyle(spark)"
      >
        <span class="reward-card-sparks__glow absolute inset-0">
          <span
            class="reward-card-sparks__shape reward-card-sparks__shape--glow absolute inset-0"
          />
        </span>
        <span class="reward-card-sparks__shape reward-card-sparks__shape--body absolute inset-0" />
      </span>
    </template>
  </div>
</template>

<style scoped>
@property --spark-angle {
  syntax: '<angle>';
  inherits: true;
  initial-value: 0deg;
}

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

.reward-card-sparks__spark--rainbow {
  --spark-rainbow: conic-gradient(
    from var(--spark-angle) in oklch longer hue,
    oklch(0.86 0.16 20),
    oklch(0.86 0.16 20)
  );
  filter: none;
}

.reward-card-sparks__shape {
  mask: var(--spark-mask) center / 100% 100% no-repeat;
}

.reward-card-sparks__shape--body {
  background: radial-gradient(circle, white 0%, white 14%, transparent 48%), var(--spark-rainbow);
}

.reward-card-sparks__glow {
  filter: blur(calc(var(--cw) * 0.02));
  opacity: 0.85;
}

.reward-card-sparks__shape--glow {
  background: var(--spark-rainbow);
  transform: scale(1.6);
}

@media (prefers-reduced-motion: no-preference) {
  .reward-card-sparks[data-active='true'] .reward-card-sparks__spark {
    animation:
      reward-card-sparks-pop 0.5s ease-out var(--spark-delay) 1 both,
      reward-card-sparks-glint 2.4s ease-in-out calc(var(--spark-delay) + 0.5s) infinite;
  }

  .reward-card-sparks[data-active='true'] .reward-card-sparks__spark--rainbow {
    animation:
      reward-card-sparks-pop 0.5s ease-out var(--spark-delay) 1 both,
      reward-card-sparks-glint 2.4s ease-in-out calc(var(--spark-delay) + 0.5s) infinite,
      reward-card-sparks-spin 3s linear infinite;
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

@keyframes reward-card-sparks-spin {
  to {
    --spark-angle: 360deg;
  }
}
</style>
