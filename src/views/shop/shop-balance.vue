<script setup lang="ts">
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { usePaperclipStore } from '@/stores/paperclips'

const paperclips = usePaperclipStore()
</script>

<template>
  <ui-paperclips data-testid="shop-balance" pill ink-amount :amount="paperclips.balance" />
</template>
