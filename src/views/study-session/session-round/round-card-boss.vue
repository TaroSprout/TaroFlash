<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiImage from '@/components/ui-kit/image.vue'
import RoundCardFront from './round-card-front.vue'
import type { RoundBoss, RoundName } from './round-look'

type RoundCardBossProps = {
  boss: RoundBoss
  name: RoundName
  numeral: string
  finished: boolean
  stamping: boolean
}

const { boss, name, numeral, finished, stamping } = defineProps<RoundCardBossProps>()

const emit = defineEmits<{
  (e: 'stamped'): void
}>()

const { t } = useI18n()
</script>

<template>
  <round-card-front
    :data-boss="boss"
    :name="name"
    :numeral="numeral"
    :finished="finished"
    :stamping="stamping"
    class="round-card-boss"
    @stamped="emit('stamped')"
  >
    <template #rules>
      <template v-if="boss === 'night-crown'">
        <div
          aria-hidden="true"
          class="absolute inset-[calc(15*var(--round-px))] rounded-[calc(40*var(--round-px))] border-[length:calc(2*var(--round-px))] border-(--round-rule)"
        ></div>
        <div
          aria-hidden="true"
          class="absolute inset-[calc(21*var(--round-px))] rounded-[calc(34*var(--round-px))] border-[length:calc(1*var(--round-px))] border-(--round-rule-inner)"
        ></div>
      </template>
      <template v-else-if="boss === 'gilt-edge'">
        <div
          aria-hidden="true"
          class="absolute inset-[calc(9*var(--round-px))] rounded-[calc(46*var(--round-px))] bg-(--round-face-inner)"
        ></div>
        <div
          aria-hidden="true"
          class="absolute inset-[calc(18*var(--round-px))] rounded-[calc(36*var(--round-px))] border-[length:calc(1.72*var(--round-px))] border-(--round-rule)"
        ></div>
        <div
          data-testid="round-card__tab-row"
          class="absolute inset-x-0 top-[calc(-13*var(--round-px))] flex justify-center"
        >
          <span
            data-testid="round-card__tab"
            class="rounded-[calc(13*var(--round-px))] bg-(--round-tab) px-[calc(14*var(--round-px))] py-[calc(4*var(--round-px))] text-[calc(13*var(--round-px))] leading-[calc(16*var(--round-px))] tracking-[calc(1.56*var(--round-px))] text-(--round-on-tab)"
          >
            {{ t('study-session.round.boss-tab-label') }}
          </span>
        </div>
      </template>
      <div
        v-else
        aria-hidden="true"
        class="absolute inset-[calc(15*var(--round-px))] rounded-[calc(40*var(--round-px))] border-[length:calc(2*var(--round-px))] border-dashed border-(--round-rule)"
      ></div>
    </template>
    <template #window>
      <div
        data-testid="round-card__window"
        aria-hidden="true"
        class="absolute top-[calc(52*var(--round-px))] left-[calc(40*var(--round-px))] h-[calc(163*var(--round-px))] w-[calc(190*var(--round-px))]"
      >
        <ui-image :src="`round-boss-${boss}`" class="size-full" />
      </div>
    </template>
  </round-card-front>
</template>

<style scoped>
.round-card-boss[data-boss='night-crown'] {
  --round-face: var(--color-boss-night-face);
  --round-rule: var(--color-boss-night-gilt);
  --round-rule-inner: var(--color-boss-night-gilt-deep);
  --round-sparkle: var(--color-boss-night-gilt);
  --round-ink: var(--color-boss-night-gilt);
  --round-pill: var(--color-boss-night-gilt);
  --round-on-pill: var(--color-boss-night-on-gilt);
}

.round-card-boss[data-boss='gilt-edge'] {
  --round-face: var(--color-boss-gilt-frame);
  --round-face-inner: var(--color-boss-gilt-face);
  --round-rule: var(--color-boss-gilt-rule);
  --round-sparkle: var(--color-boss-gilt-rule);
  --round-ink: var(--color-boss-gilt-ink);
  --round-pill: var(--color-boss-gilt-ink);
  --round-on-pill: var(--color-boss-gilt-on-ink);
  --round-tab: var(--color-boss-gilt-tab);
  --round-on-tab: var(--color-boss-gilt-on-ink);
}

.round-card-boss[data-boss='wax-seal'] {
  --round-face: var(--color-boss-wax-face);
  --round-rule: var(--color-boss-wax-seal);
  --round-sparkle: var(--color-boss-wax-seal);
  --round-ink: var(--color-boss-wax-ink);
  --round-pill: var(--color-boss-wax-ink);
  --round-on-pill: var(--color-boss-wax-face);
}
</style>
