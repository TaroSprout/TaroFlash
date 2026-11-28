<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import PayoutCardFrame from './payout-card-frame.vue'

type PayoutCardBonusProps = {
  level: number
  label: string
  live: boolean
}

const { level, label, live } = defineProps<PayoutCardBonusProps>()

const TONES = ['orange', 'red', 'magenta']
const FLAME_SIZES = [0.075, 0.064, 0.052]
const TONE_KEYS = [
  'base',
  'wash-0',
  'wash-1',
  'wash-2',
  'wash-3',
  'wash-4',
  'metal-0',
  'metal-1',
  'metal-2',
  'metal-3',
  'metal-4',
  'metal-5',
  'metal-6',
  'flame',
  'ink'
]

const step = computed(() => {
  const rounded = Math.round(level)
  const floored = Math.max(rounded, 1)

  return Math.min(floored, TONES.length)
})

const tone_vars = computed(() => {
  const tone = TONES[step.value - 1]
  const entries = TONE_KEYS.map((key) => [`--foil-${key}`, `var(--color-foil-${tone}-${key})`])

  return Object.fromEntries(entries)
})

const flame_style = computed(() => {
  const size = `calc(var(--cw) * ${FLAME_SIZES[step.value - 1]})`

  return { width: size, height: size }
})
</script>

<template>
  <payout-card-frame
    data-testid="payout-card-bonus"
    :label="label"
    :live="live"
    :style="tone_vars"
    class="payout-card-bonus [--card-index-ink:var(--foil-ink)] [--card-panel:var(--color-reward-foil-panel)] [--card-sheen-ms:1.6s]"
  >
    <template #material>
      <div
        class="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_20%,rgb(255_255_255/0.7)_45%,transparent_62%)] mix-blend-overlay"
      />

      <div class="absolute inset-0">
        <div
          data-testid="payout-card-bonus__pattern"
          class="bgx-bank-note size-full bgx-color-(--foil-metal-0) bgx-opacity-16 bgx-size-[calc(var(--cw)*0.549)]"
        />
      </div>

      <div
        data-testid="payout-card-bonus__glide"
        class="payout-card-bonus__glide pointer-events-none absolute -top-[10%] -bottom-[10%] left-0 z-1 w-3/5"
      />

      <div
        data-testid="payout-card-bonus__edge"
        class="payout-card-bonus__edge pointer-events-none absolute -inset-px z-1 box-border overflow-hidden p-[7px]"
      >
        <div class="payout-card-bonus__edge-glide pointer-events-none absolute" />
      </div>
    </template>

    <template #medal>
      <ui-icon src="flame" class="size-[58%] text-(--foil-flame)" />
    </template>

    <template #index>
      <ui-icon
        v-for="flame in step"
        :key="flame"
        src="flame"
        class="payout-card-bonus__flame block flex-none overflow-visible"
        :style="flame_style"
      />
    </template>
  </payout-card-frame>
</template>

<style scoped>
.payout-card-bonus {
  --card-face:
    linear-gradient(160deg, rgb(255 255 255 / 0.35), transparent 55%),
    conic-gradient(
      from 200deg at 42% 48%,
      var(--foil-wash-0),
      var(--foil-wash-1),
      var(--foil-wash-2),
      var(--foil-wash-3),
      var(--foil-wash-4),
      var(--foil-wash-0)
    ),
    var(--foil-base);
  --card-sheen: linear-gradient(
    115deg,
    transparent 22%,
    color-mix(in srgb, var(--foil-wash-0) 45%, transparent) 34%,
    color-mix(in srgb, var(--foil-wash-1) 45%, transparent) 44%,
    color-mix(in srgb, var(--foil-wash-2) 45%, transparent) 52%,
    color-mix(in srgb, var(--foil-wash-3) 45%, transparent) 62%,
    transparent 78%
  );
  --foil-metal: linear-gradient(
    135deg,
    var(--foil-metal-0) 0%,
    var(--foil-metal-1) 14%,
    var(--foil-metal-2) 28%,
    var(--foil-metal-3) 36%,
    var(--foil-metal-4) 44%,
    var(--foil-metal-1) 58%,
    var(--foil-metal-5) 74%,
    var(--foil-metal-1) 86%,
    var(--foil-metal-6) 100%
  );
}

.payout-card-bonus__glide {
  background: linear-gradient(
    105deg,
    transparent 20%,
    color-mix(in srgb, var(--color-reward-foil-highlight) 30%, transparent) 50%,
    transparent 80%
  );
  transform: translateX(-110%);
}

.payout-card-bonus__edge {
  border-radius: calc(var(--card-radius) + 1px);
  background: var(--foil-metal);
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(#000 0 0) content-box exclude,
    linear-gradient(#000 0 0);
}

.payout-card-bonus__edge-glide {
  top: calc(var(--cw) * -0.2443 + var(--card-margin) + 1px);
  left: 1px;
  width: calc(var(--cw) * 0.6);
  height: calc(var(--cw) * 1.3714);
  background: linear-gradient(
    105deg,
    transparent 20%,
    color-mix(in srgb, var(--color-reward-foil-highlight) 75%, transparent) 50%,
    transparent 80%
  );
  transform: translateX(-110%);
}

.payout-card-bonus__flame :deep(path) {
  fill: currentColor;
  stroke: var(--color-reward-foil-highlight);
  stroke-width: 1.85;
  paint-order: stroke;
}

@media (prefers-reduced-motion: no-preference) {
  [data-live='true'] .payout-card-bonus__glide,
  [data-live='true'] .payout-card-bonus__edge-glide {
    animation: payout-card-bonus-glide 5s ease-in-out 1.2s infinite;
  }
}

@keyframes payout-card-bonus-glide {
  0% {
    transform: translateX(-110%);
  }
  65%,
  100% {
    transform: translateX(190%);
  }
}
</style>
