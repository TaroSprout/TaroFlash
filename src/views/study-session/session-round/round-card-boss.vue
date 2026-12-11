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
}

const { boss, name, numeral, finished } = defineProps<RoundCardBossProps>()

const { t } = useI18n()
</script>

<template>
  <round-card-front
    :data-boss="boss"
    :name="name"
    :numeral="numeral"
    :finished="finished"
    class="round-card-boss"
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
  --round-face: var(--color-brown-800);
  --round-rule: var(--color-yellow-500);
  --round-rule-inner: var(--color-yellow-700);
  --round-sparkle: var(--color-yellow-500);
  --round-ink: var(--color-yellow-500);
  --round-pill: var(--color-yellow-500);
  --round-on-pill: var(--color-brown-700);
}

.round-card-boss[data-boss='gilt-edge'] {
  --round-face: var(--color-yellow-500);
  --round-face-inner: var(--color-brown-50);
  --round-rule: var(--color-yellow-700);
  --round-sparkle: var(--color-yellow-700);
  --round-ink: var(--color-red-700);
  --round-pill: var(--color-red-700);
  --round-on-pill: var(--color-white);
  --round-tab: var(--color-red-500);
  --round-on-tab: var(--color-white);
}

.round-card-boss[data-boss='wax-seal'] {
  --round-face: var(--color-brown-100);
  --round-rule: var(--color-red-600);
  --round-sparkle: var(--color-red-600);
  --round-ink: var(--color-purple-700);
  --round-pill: var(--color-purple-700);
  --round-on-pill: var(--color-brown-100);
}
</style>
