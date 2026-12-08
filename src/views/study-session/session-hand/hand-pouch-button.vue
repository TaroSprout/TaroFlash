<script setup lang="ts">
import UiButton from '@/components/ui-kit/button/index.vue'
import { useI18n } from 'vue-i18n'

const emit = defineEmits<{
  (e: 'press'): void
}>()

const { t } = useI18n()
</script>

<template>
  <ui-button
    neutral
    data-testid="session-header__pouch"
    icon-left="pouch"
    icon-only
    @press="emit('press')"
  >
    {{ t('study-session.hand.pouch-button') }}
  </ui-button>
</template>
