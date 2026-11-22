<script setup lang="ts">
import UiButton from '@/components/ui-kit/button/index.vue'
import { useI18n } from 'vue-i18n'

type ReviewInboxNavButtonProps = {
  direction: 'prev' | 'next'
  disabled?: boolean
}

const { direction, disabled = false } = defineProps<ReviewInboxNavButtonProps>()

const emit = defineEmits<{ press: [] }>()

const { t } = useI18n()
</script>

<template>
  <ui-button
    neutral
    v-if="!disabled"
    :data-testid="`review-inbox__${direction}-btn`"
    :icon-left="direction === 'prev' ? 'chevron-left' : 'chevron-right'"
    icon-only
    :disabled="disabled"
    class="absolute! top-1/2 z-20 -translate-y-2/3 shadow-xs"
    :class="direction === 'prev' ? '-left-3 content-sm:-left-8' : '-right-3 content-sm:-right-8'"
    size="lg"
    :sfx="{ press: 'ui.press' }"
    @press="emit('press')"
  >
    {{ t(direction === 'prev' ? 'review-inbox.prev-button' : 'review-inbox.next-button') }}
  </ui-button>
</template>
