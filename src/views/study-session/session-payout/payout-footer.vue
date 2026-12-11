<script setup lang="ts">
import type { gsap } from 'gsap'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { hideFooter } from '@/utils/animations/payout-awards'
import { revealAndCount } from '@/utils/animations/payout-footer'
import { handBack, settled } from '@/utils/motion/interrupt'
import { emitSfx } from '@/sfx/bus'
import type { SfxRole } from '@/sfx/roles'

type PayoutFooterProps = {
  is_dealt: boolean
  total_earned: number
}

const { is_dealt, total_earned } = defineProps<PayoutFooterProps>()

defineExpose({ reveal, cancel })

const emit = defineEmits<{
  (e: 'cash-out'): void
}>()

const { t } = useI18n()

const footer = useTemplateRef<HTMLElement>('footer')

const counted = ref<number | null>(is_dealt ? null : 0)

let revealing: gsap.core.Animation | undefined

const shown_total = computed(() => counted.value ?? total_earned)

onMounted(() => {
  if (!is_dealt && footer.value) hideFooter(footer.value)
})

onBeforeUnmount(cancel)

function reveal(entrance_sfx: SfxRole): Promise<void> {
  const el = footer.value

  if (!el) return Promise.resolve()

  const hooks = {
    onEnter: () => emitSfx(entrance_sfx),
    onCount: (value: number) => (counted.value = value)
  }

  revealing = revealAndCount(el, total_earned, hooks)

  return settled(revealing).then(settle)
}

function cancel() {
  if (revealing && footer.value) handBack(revealing, footer.value)

  settle()
}

function settle() {
  counted.value = null
}
</script>

<template>
  <div
    ref="footer"
    data-testid="session-payout__footer"
    class="mx-auto flex w-full max-w-95 flex-col items-center gap-3"
  >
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
          <ui-paperclips :amount="shown_total" />
        </span>
      </span>
    </ui-button>
  </div>
</template>
