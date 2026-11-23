<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { pressDockPopover, useDockKeyNames } from '@/composables/dock'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { slideDownBlurOut, slideUpBlurIn } from '@/utils/animations/phone'
import TaroPhoneSm from './taro-phone-sm.vue'

const { t } = useI18n()
const store = useTaroPhoneStore()
const anchor = useTemplateRef<HTMLElement>('anchor')
useDockKeyNames(popoverNames, anchor)

function popoverNames(): string[] {
  return ['taro-phone']
}

function onPress() {
  pressDockPopover('taro-phone', anchor.value)
}
</script>

<template>
  <button
    ref="anchor"
    type="button"
    data-testid="taro-phone-dock-chip"
    class="relative block size-full"
    :aria-label="t('phone.launcher.title')"
    @click="onPress"
  >
    <transition :css="false" @enter="slideUpBlurIn" @leave="slideDownBlurOut">
      <taro-phone-sm v-show="!store.is_open" class="absolute left-1/2 top-1/2 -translate-1/2" />
    </transition>
  </button>
</template>
