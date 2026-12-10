<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SlottedKey } from '@shared/powerups'
import { FortuneMark, PowerupCard, presentationOf } from '@/components/items'
import { currentLocale } from '@/i18n'
import { useStudySessionContext } from '../composables/study-session-context'

defineExpose({
  cards: () => bySlot(card_els.value),
  floaters: () => bySlot(floater_els.value)
})

const { view } = useStudySessionContext()
const { session_loadout, arrival_preview } = view

const { t } = useI18n()

const card_els = useTemplateRef<HTMLElement[]>('cards')
const floater_els = useTemplateRef<HTMLElement[]>('floaters')

const loadout = computed(() =>
  session_loadout.value.map((key, slot) => {
    const name = t(`shop.item.${key}.name`)
    const fortune = raiseOf(key)
    const raise = formatFortune(fortune)

    return { key, slot, name, raise, ...presentationOf(key) }
  })
)

function raiseOf(key: SlottedKey): number {
  const firing = arrival_preview.value?.firings.find((fired) => fired.key === key)

  return firing?.fortune ?? 0
}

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
  <div
    data-testid="study-loadout"
    role="group"
    :aria-label="t('study-session.studying.loadout-label')"
    class="flex justify-center gap-2"
  >
    <div
      v-for="item in loadout"
      ref="cards"
      :key="item.slot"
      data-testid="study-loadout__card"
      data-study-slot
      :data-key="item.key"
      :data-slot="item.slot"
      class="relative w-16"
    >
      <powerup-card :division="item.division" :palette="item.palette" :icon="item.icon" />
      <span class="sr-only">{{ item.name }}</span>
      <span
        ref="floaters"
        data-testid="study-loadout__floater"
        :data-slot="item.slot"
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-full text-center text-base whitespace-nowrap opacity-0"
      >
        <fortune-mark data-palette="purple">
          {{ t('study-session.score.fortune-raise-label', { amount: item.raise }) }}
        </fortune-mark>
      </span>
    </div>
  </div>
</template>
