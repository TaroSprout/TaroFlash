<script setup lang="ts">
import { computed } from 'vue'
import { formatCount } from '@/utils/number'
import UiIcon from './icon.vue'

type PaperclipsProps = {
  amount?: number
  signed?: boolean
  inkAmount?: boolean
  scaleIcon?: boolean
  pill?: boolean
}

const {
  amount,
  signed = false,
  inkAmount = false,
  scaleIcon = false,
  pill = false
} = defineProps<PaperclipsProps>()

const loading = computed(() => amount === undefined)

const label = computed(() => {
  if (amount === undefined) return ''

  const formatted = formatCount(amount)

  return signed ? `+${formatted}` : formatted
})
</script>

<template>
  <span
    data-testid="ui-kit-paperclips"
    :data-palette="inkAmount ? undefined : 'brand'"
    :data-pill="pill || undefined"
    :aria-busy="loading || undefined"
    class="group/paperclips inline-flex items-center gap-0.5 data-[palette]:text-(--color-accent) data-[pill]:h-10 data-[pill]:rounded-4 data-[pill]:bg-raised data-[pill]:px-3 data-[pill]:not-data-[palette]:text-ink"
  >
    <ui-icon
      data-testid="ui-kit-paperclips__icon"
      src="paperclip"
      :data-palette="inkAmount ? 'brand' : undefined"
      :class="[scaleIcon ? 'size-[1em]' : 'size-4', 'data-[palette]:text-(--color-accent)']"
    />
    <span
      v-if="loading"
      data-testid="ui-kit-paperclips__skeleton"
      class="bg-skeleton shimmer relative inline-block h-[1em] w-[2em] rounded-1"
    ></span>
    <span
      v-else
      data-testid="ui-kit-paperclips__amount"
      class="self-baseline group-data-[pill]/paperclips:self-center"
      >{{ label }}</span
    >
  </span>
</template>
