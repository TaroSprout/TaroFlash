<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppShell from '@/components/taro-phone/app-shell.vue'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { useFeedbackModal } from '@/composables/feedback'

const { t } = useI18n()
const phone = useTaroPhoneStore()
const feedbackModal = useFeedbackModal()

function onPress() {
  const { result } = feedbackModal.open()

  phone.openApp(result)
}
</script>

<template>
  <app-shell
    :title="t('phone.apps.feedback.title')"
    data-palette="green"
    icon-src="feedback"
    hover-icon-src="feedback-hover"
    @press="onPress"
  />
</template>
