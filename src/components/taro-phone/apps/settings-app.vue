<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppShell from '@/components/taro-phone/app-shell.vue'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { openModal } from '@/overlay'

const { t } = useI18n()
const phone = useTaroPhoneStore()

function onPress() {
  const close_promise = openModal('settings')

  phone.openApp(close_promise)
}
</script>

<template>
  <app-shell
    :title="t('phone.apps.settings.title')"
    data-palette="pink"
    icon-src="settings"
    hover-icon-src="settings-hover"
    @press="onPress"
  />
</template>
