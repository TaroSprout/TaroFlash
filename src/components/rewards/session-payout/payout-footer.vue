<script setup lang="ts">
import type { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { hideFooter, revealFooter } from '@/utils/animations/payout-awards'
import { handBack } from '@/utils/motion/interrupt'
import { emitSfx } from '@/sfx/bus'
import type { SfxRole } from '@/sfx/roles'
import type { PayoutBalance } from './payout'

type PayoutFooterProps = {
  is_dealt: boolean
  total_earned: number
  balance: PayoutBalance | null
}

const { is_dealt, total_earned, balance } = defineProps<PayoutFooterProps>()

defineExpose({ reveal })

const emit = defineEmits<{
  (e: 'cash-out'): void
}>()

const { t } = useI18n()

const footer = useTemplateRef<HTMLElement>('footer')

let revealing: gsap.core.Animation | undefined

onMounted(() => {
  if (!is_dealt && footer.value) hideFooter(footer.value)
})

onBeforeUnmount(() => {
  if (revealing && footer.value) handBack(revealing, footer.value)
})

function reveal(entrance_sfx: SfxRole) {
  if (!footer.value) return

  const onEnter = () => emitSfx(entrance_sfx)

  revealing = revealFooter(onEnter)(footer.value)
}
</script>

<template>
  <div
    ref="footer"
    data-testid="session-payout__footer"
    class="mx-auto flex w-full max-w-95 flex-col items-center gap-3"
  >
    <div
      v-if="balance"
      data-testid="session-payout__balance"
      class="flex items-center gap-2 text-lg text-ink"
    >
      <ui-paperclips :amount="balance.before" />
      <span aria-hidden="true">→</span>
      <ui-paperclips data-testid="session-payout__balance-after" :amount="balance.after" iconless />
    </div>

    <ui-button
      data-testid="session-payout__cash-out"
      full-width
      size="xl"
      :sfx="{ press: 'nav.page-forward' }"
      @press="emit('cash-out')"
    >
      <span class="flex items-center gap-2">
        {{ t('session-payout.cash-out-button') }}
        <span
          data-testid="session-payout__cash-out-chip"
          class="bg-(--color-on-accent) text-(--color-accent) px-1 py-0.5 rounded-1.5"
        >
          <ui-paperclips :amount="total_earned" />
        </span>
      </span>
    </ui-button>
  </div>
</template>
