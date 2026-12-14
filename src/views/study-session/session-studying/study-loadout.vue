<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PayoutFiring, SlottedKey } from '@shared/powerups'
import type { PayoutStep } from '@type/study-session'
import { FortuneMark, PowerupCard, presentationOf } from '@/components/items'
import { currentLocale } from '@/i18n'
import { cardScoreSlots } from '@/utils/animations/card-score'
import { formatCount } from '@/utils/number'
import { useStudySessionContext } from '../composables/study-session-context'
import type { LoadoutHandle } from '../composables/use-study-session'

type Raise = Pick<PayoutFiring, 'fortune' | 'points'>

defineExpose({
  cards: () => bySlot(card_els.value),
  floaters: () => bySlot(floater_els.value)
})

const { view, handles } = useStudySessionContext()
const { session_loadout, arrival_preview } = view

const { t } = useI18n()

const card_els = useTemplateRef<HTMLElement[]>('cards')
const floater_els = useTemplateRef<HTMLElement[]>('floaters')
const fail_steps = shallowRef<readonly PayoutStep[]>([])
const loadout_handle: LoadoutHandle = { fire }

const loadout = computed(() =>
  session_loadout.value.map((key, slot) => {
    const name = t(`shop.item.${key}.name`)
    const raised = raiseOf(key)
    const pays_points = raised.points > 0
    const raise = pays_points ? pointsLabel(raised.points) : fortuneLabel(raised.fortune)

    return { key, slot, name, raise, pays_points, ...presentationOf(key) }
  })
)

onMounted(() => handles.registerLoadout(loadout_handle))

onBeforeUnmount(() => handles.unregisterLoadout(loadout_handle))

function fire(steps: readonly PayoutStep[]) {
  const targets = { cards: bySlot(card_els.value), floaters: bySlot(floater_els.value) }

  fail_steps.value = steps

  return cardScoreSlots(session_loadout.value, targets, steps)
}

function raiseOf(key: SlottedKey): Raise {
  const failed = fail_steps.value.find((step) => step.firing.key === key)
  const previewed = arrival_preview.value?.steps.find((step) => step.firing.key === key)

  return failed?.firing ?? previewed?.firing ?? { fortune: 0, points: 0 }
}

function pointsLabel(points: number): string {
  const whole_points = Math.floor(points)
  const amount = formatCount(whole_points)

  return t('study-session.score.points-raise-label', { amount })
}

function fortuneLabel(fortune: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const amount = formatter.format(fortune)

  return t('study-session.score.fortune-raise-label', { amount })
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
        <template v-if="item.pays_points">{{ item.raise }}</template>
        <fortune-mark v-else data-palette="purple">{{ item.raise }}</fortune-mark>
      </span>
    </div>
  </div>
</template>
