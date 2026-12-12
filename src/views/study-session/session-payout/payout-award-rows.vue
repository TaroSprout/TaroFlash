<script setup lang="ts">
import type { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiListRow from '@/components/ui-kit/list-row.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { dealSfx } from '@/components/rewards'
import { dealRows, hideRows, restRows } from '@/utils/animations/payout-rows'
import { handBack, settled } from '@/utils/motion/interrupt'
import { emitSfx } from '@/sfx/bus'
import { rowLabelOf, type PayoutAward } from './payout'

type PayoutAwardRowsProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const { awards, is_dealt } = defineProps<PayoutAwardRowsProps>()

defineExpose({ deal, cancel })

const { t } = useI18n()

const rows = useTemplateRef<InstanceType<typeof UiListRow>[]>('rows')

let dealing: gsap.core.Timeline | undefined
let hidden = false

onMounted(() => {
  const els = rowElements()

  if (is_dealt || !els.length) return

  hidden = true
  hideRows(els)
})

onBeforeUnmount(cancel)

function deal(): Promise<void> {
  const els = rowElements()

  if (!els.length) return Promise.resolve()

  dealing = dealRows(els, announce)
  hidden = false

  return settled(dealing)
}

function cancel() {
  const els = rowElements()

  if (dealing) handBack(dealing, els)
  if (hidden) restRows(els)

  hidden = false
}

function rowElements(): HTMLElement[] {
  return (rows.value ?? []).map((row) => row.$el as HTMLElement)
}

function announce(index: number) {
  const role = dealSfx(index)

  emitSfx(role)
}
</script>

<template>
  <ul data-testid="session-payout__awards" class="flex flex-col gap-2">
    <ui-list-row
      v-for="award in awards"
      :key="award.key"
      ref="rows"
      as="li"
      data-testid="session-payout__award-row"
      data-payout-drop
      :data-key="award.key"
    >
      <span data-testid="session-payout__award-label">{{
        t(rowLabelOf(award.key), award.params)
      }}</span>

      <template #trailing>
        <ui-paperclips data-palette="blue" :amount="award.amount" />
      </template>
    </ui-list-row>
  </ul>
</template>
