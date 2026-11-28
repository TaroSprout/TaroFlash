<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'

type PayoutCardFrameProps = {
  label: string
  front: boolean
  sparks?: boolean
}

const { label, front, sparks = false } = defineProps<PayoutCardFrameProps>()

defineSlots<{
  material?: () => unknown
  medal?: () => unknown
  index?: () => unknown
}>()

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
    data-testid="payout-card__face"
    role="img"
    :aria-label="label"
    :data-front="front"
    class="payout-card relative block aspect-card w-(--cw) [--card-margin:calc(var(--cw)*0.13)] [--card-radius:clamp(14px,calc(var(--cw)*0.22),70px)]"
  >
    <div
      data-testid="payout-card__face"
      class="relative isolate size-full rotate-(--card-tilt) overflow-hidden rounded-(--card-radius) shadow-xs [background:var(--card-face)]"
    >
      <slot name="material" />

      <div class="absolute inset-(--card-margin)">
        <div class="payout-card__panel absolute inset-0 [background:var(--card-panel)]">
          <div class="absolute inset-0 flex items-center justify-center">
            <div
              class="flex h-[calc(var(--cw)*0.48)] w-[calc(var(--cw)*0.5)] items-center justify-center"
            >
              <slot name="medal" />
            </div>
          </div>
        </div>
      </div>

      <div
        data-testid="payout-card__index-top"
        class="absolute top-[calc(var(--cw)*0.181)] left-[calc(var(--cw)*0.869)] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[calc(var(--cw)*0.005)] text-(--card-index-ink)"
      >
        <slot name="index" />
      </div>

      <div
        data-testid="payout-card__index-bottom"
        class="absolute bottom-[calc(var(--cw)*0.181)] left-[calc(var(--cw)*0.131)] flex -translate-x-1/2 translate-y-1/2 rotate-180 flex-col items-center gap-[calc(var(--cw)*0.005)] text-(--card-index-ink)"
      >
        <slot name="index" />
      </div>

      <span class="payout-card__sheen pointer-events-none absolute inset-0" />
    </div>

    <ui-icon
      v-for="(spark, index) in sparks ? SPARKS : []"
      :key="index"
      src="spark"
      data-testid="payout-card__spark"
      :class="[
        'payout-card__spark pointer-events-none absolute text-(--color-reward-spark)',
        spark.place
      ]"
      :style="sparkStyle(spark)"
    />
  </div>
</template>

<style scoped>
.payout-card__panel {
  --r: calc(var(--cw) * 0.163);
  --c1: calc(var(--cw) * 0.315);
  --c2: calc(var(--cw) * 0.24);
  --c3: calc(var(--cw) * 0.187);
  --c4: calc(var(--cw) * 0.053);
  --c5: calc(var(--cw) * 0.2455);
  --c6: calc(var(--cw) * 0.0133);

  clip-path: polygon(
    0 var(--r),
    calc(var(--r) * 0.0761) calc(var(--r) * 0.6173),
    calc(var(--r) * 0.2929) calc(var(--r) * 0.2929),
    calc(var(--r) * 0.6173) calc(var(--r) * 0.0761),
    var(--r) 0,
    calc(100% - var(--c1)) 0,
    calc(100% - var(--c5)) var(--c6),
    calc(100% - var(--c3)) var(--c4),
    calc(100% - var(--c4)) var(--c3),
    calc(100% - var(--c6)) var(--c5),
    100% var(--c1),
    100% calc(100% - var(--r)),
    calc(100% - var(--r) * 0.0761) calc(100% - var(--r) * 0.6173),
    calc(100% - var(--r) * 0.2929) calc(100% - var(--r) * 0.2929),
    calc(100% - var(--r) * 0.6173) calc(100% - var(--r) * 0.0761),
    calc(100% - var(--r)) 100%,
    var(--c1) 100%,
    var(--c5) calc(100% - var(--c6)),
    var(--c3) calc(100% - var(--c4)),
    var(--c4) calc(100% - var(--c3)),
    var(--c6) calc(100% - var(--c5)),
    0 calc(100% - var(--c1))
  );
  clip-path: shape(
    from var(--r) 0,
    line to calc(100% - var(--c1)) 0,
    curve to calc(100% - var(--c3)) var(--c4) with calc(100% - var(--c2)) 0,
    line to calc(100% - var(--c4)) var(--c3),
    curve to 100% var(--c1) with 100% var(--c2),
    line to 100% calc(100% - var(--r)),
    arc to calc(100% - var(--r)) 100% of var(--r) cw,
    line to var(--c1) 100%,
    curve to var(--c3) calc(100% - var(--c4)) with var(--c2) 100%,
    line to var(--c4) calc(100% - var(--c3)),
    curve to 0 calc(100% - var(--c1)) with 0 calc(100% - var(--c2)),
    line to 0 var(--r),
    arc to var(--r) 0 of var(--r) cw,
    close
  );
}

.payout-card__sheen {
  background: var(--card-sheen);
  transform: translateX(135%);
}

.payout-card__spark {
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
  .payout-card[data-front='true'] .payout-card__sheen {
    animation: payout-card-sweep var(--card-sheen-ms) cubic-bezier(0.45, 0, 0.25, 1) 0.35s 1 both;
  }

  .payout-card[data-front='true'] .payout-card__spark {
    animation:
      payout-card-pop 0.5s ease-out var(--spark-delay) 1 both,
      payout-card-glint 2.4s ease-in-out calc(var(--spark-delay) + 0.5s) infinite;
  }
}

@media (prefers-reduced-motion: reduce) {
  .payout-card[data-front='true'] .payout-card__spark {
    opacity: 1;
    transform: none;
  }
}

@keyframes payout-card-sweep {
  from {
    transform: translateX(-135%);
  }
  to {
    transform: translateX(135%);
  }
}

@keyframes payout-card-pop {
  from {
    opacity: 0;
    transform: scale(0.2) rotate(-40deg);
  }
  to {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

@keyframes payout-card-glint {
  0%,
  100% {
    transform: scale(1) rotate(0deg);
  }
  50% {
    transform: scale(0.78) rotate(20deg);
  }
}
</style>
