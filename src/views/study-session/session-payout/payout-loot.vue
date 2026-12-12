<script setup lang="ts">
import type { gsap } from 'gsap'
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiDivider from '@/components/ui-kit/divider.vue'
import { PowerupCard, presentationOf } from '@/components/items'
import { dealSfx } from '@/components/rewards'
import { emitSfx } from '@/sfx/bus'
import { dealLoot, hideLoot, restLoot } from '@/utils/animations/payout-loot'
import { handBack, settled } from '@/utils/motion/interrupt'
import { formatCount } from '@/utils/number'
import type { PayoutLoot } from './payout'

type PayoutLootProps = {
  loot: readonly PayoutLoot[]
  is_dealt: boolean
}

const { loot, is_dealt } = defineProps<PayoutLootProps>()

defineExpose({ deal, cancel })

const { t } = useI18n()

const heading = useTemplateRef<InstanceType<typeof UiDivider>>('heading')
const cards = useTemplateRef<HTMLElement[]>('cards')

let dealing: gsap.core.Timeline | undefined
let hidden = false

const shown = computed(() =>
  loot.map((item) => ({
    ...item,
    ...presentationOf(item.key),
    count_label: formatCount(item.count)
  }))
)

onMounted(() => {
  const heading_el = headingEl()
  const card_els = cards.value ?? []

  if (is_dealt || !heading_el) return

  hidden = true
  hideLoot(heading_el, card_els)
})

onBeforeUnmount(cancel)

function deal(): Promise<void> {
  const heading_el = headingEl()
  const card_els = cards.value ?? []

  if (!heading_el) return Promise.resolve()

  dealing = dealLoot(heading_el, card_els, announce)
  hidden = false

  return settled(dealing)
}

function cancel() {
  const heading_el = headingEl()
  const card_els = cards.value ?? []

  if (dealing && heading_el) handBack(dealing, [heading_el, ...card_els])
  if (hidden && heading_el) restLoot(heading_el, card_els)

  hidden = false
}

function headingEl(): HTMLElement | undefined {
  return heading.value?.$el
}

function announce(index: number) {
  const role = dealSfx(index)

  emitSfx(role)
}
</script>

<template>
  <section data-testid="session-payout__loot-section" class="flex flex-col gap-3">
    <ui-divider ref="heading" dashed data-payout-fade>
      <template #start>
        <h3
          data-testid="session-payout__loot-heading"
          class="shrink-0 font-display text-lg text-ink-muted"
        >
          {{ t('session-payout.loot-heading') }}
        </h3>
      </template>
    </ui-divider>

    <div
      data-testid="session-payout__loot"
      class="grid min-h-24 grid-cols-[repeat(auto-fill,--spacing(16))] gap-3"
    >
      <div
        v-for="item in shown"
        :key="item.key"
        ref="cards"
        data-testid="session-payout__loot-item"
        data-payout-drop
        :data-key="item.key"
        class="relative w-16"
      >
        <powerup-card :division="item.division" :palette="item.palette" :icon="item.icon" />
        <ui-clipped-chip
          data-testid="session-payout__loot-count"
          class="absolute -top-1 -right-1 flex h-5.5 min-w-5.5 items-center justify-center px-2 text-base leading-none [--chip-bg:var(--color-ink)] [--chip-fg:var(--color-surface)]"
        >
          {{ item.count_label }}
        </ui-clipped-chip>
      </div>
    </div>
  </section>
</template>
