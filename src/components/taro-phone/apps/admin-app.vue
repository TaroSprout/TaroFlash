<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppShell from '@/components/taro-phone/app-shell.vue'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { openModal } from '@/overlay'

const { t } = useI18n()
const phone = useTaroPhoneStore()

function onPress() {
  const close_promise = openModal('admin')

  phone.openApp(close_promise)
}
</script>

<template>
  <app-shell
    :title="t('phone.apps.admin.title')"
    data-palette="blue"
    icon-src="inventory"
    hover-icon-src="inventory-hover"
    @press="onPress"
  />
</template>
