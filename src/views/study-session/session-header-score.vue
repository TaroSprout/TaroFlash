<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { FortuneMark, PowerupCard, presentationOf } from '@/components/items'
import { currentLocale } from '@/i18n'
import { formatCount } from '@/utils/number'
import { useStudySessionContext } from './composables/study-session-context'
import { useHeaderScoreMotion } from './composables/use-header-score-motion'

const { view } = useStudySessionContext()
const { session_loadout } = view

const { t } = useI18n()

const points = useTemplateRef<HTMLElement>('points')
const fortune = useTemplateRef<InstanceType<typeof FortuneMark>>('fortune')
const cards = useTemplateRef<HTMLElement[]>('cards')
const floaters = useTemplateRef<HTMLElement[]>('floaters')

const { shown, slot_raises } = useHeaderScoreMotion({
  points: () => points.value ?? undefined,
  fortune: () => fortune.value?.$el,
  cards: () => bySlot(cards.value),
  floaters: () => bySlot(floaters.value)
})

const points_label = computed(() => {
  const whole_points = Math.floor(shown.value.points)

  return formatCount(whole_points)
})

const fortune_label = computed(() => formatFortune(shown.value.fortune))

const loadout = computed(() =>
  session_loadout.value.map((key, slot) => {
    const raise = formatFortune(slot_raises.value[slot] ?? 0)

    return { key, raise, ...presentationOf(key) }
  })
)

function formatFortune(fortune: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  return formatter.format(fortune)
}

function bySlot(els: HTMLElement[] | null): HTMLElement[] {
  const slotted = [...(els ?? [])]

  return slotted.sort((a, b) => Number(a.dataset.slot) - Number(b.dataset.slot))
}
</script>

<template>
  <div data-testid="session-header-score" class="flex flex-col items-center gap-3.5">
    <div
      data-testid="session-header-score__tally"
      class="flex items-center gap-1.5 font-display text-ink"
    >
      <span ref="points" data-testid="session-header-score__points" class="text-6xl leading-[0.8]">
        {{ points_label }}
      </span>
      <span data-testid="session-header-score__times" aria-hidden="true" class="text-4xl">
        {{ t('study-session.score.times-label') }}
      </span>
      <span data-testid="session-header-score__times-sr" class="sr-only">
        {{ t('study-session.score.times-sr-label') }}
      </span>
      <fortune-mark ref="fortune" data-palette="purple" class="text-2xl">
        {{ fortune_label }}
      </fortune-mark>
    </div>

    <div v-if="loadout.length" data-testid="session-header-score__loadout" class="-mb-7 flex gap-2">
      <div
        v-for="(item, slot) in loadout"
        ref="cards"
        :key="slot"
        data-testid="session-header-score__loadout-card"
        :data-key="item.key"
        :data-slot="slot"
        class="relative w-16"
      >
        <powerup-card :division="item.division" :palette="item.palette" :icon="item.icon" />
        <span
          ref="floaters"
          data-testid="session-header-score__loadout-floater"
          :data-slot="slot"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-full text-center text-base whitespace-nowrap opacity-0"
        >
          <fortune-mark data-palette="purple">
            {{ t('study-session.score.fortune-raise-label', { amount: item.raise }) }}
          </fortune-mark>
        </span>
      </div>
    </div>
  </div>
</template>
