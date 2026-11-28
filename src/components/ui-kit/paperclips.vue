<script setup lang="ts">
import UiIcon from './icon.vue'

type PaperclipsProps = {
  amount: number
  signed?: boolean
  inkAmount?: boolean
  scaleIcon?: boolean
}

const {
  amount,
  signed = false,
  inkAmount = false,
  scaleIcon = false
} = defineProps<PaperclipsProps>()
</script>

<template>
  <span
    data-testid="ui-kit-paperclips"
    :data-palette="inkAmount ? undefined : 'brand'"
    class="inline-flex items-center gap-0.5 data-[palette]:text-(--color-accent)"
  >
    <ui-icon
      data-testid="ui-kit-paperclips__icon"
      src="paperclip"
      :data-palette="inkAmount ? 'brand' : undefined"
      :class="[scaleIcon ? 'size-[1em]' : 'size-4', 'data-[palette]:text-(--color-accent)']"
    />
    <span data-testid="ui-kit-paperclips__amount" class="self-baseline">{{
      signed ? `+${amount}` : amount
    }}</span>
  </span>
</template>
