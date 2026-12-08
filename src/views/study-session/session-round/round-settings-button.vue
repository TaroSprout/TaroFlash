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
    data-testid="session-header__settings"
    icon-left="hammer"
    icon-only
    @press="emit('press')"
  >
    {{ t('study-session.round.settings-button') }}
  </ui-button>
</template>
