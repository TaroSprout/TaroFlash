<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'

type BackKeyProps = {
  look: 'faceless' | 'solid'
}

const { look } = defineProps<BackKeyProps>()

const router = useRouter()
const { t } = useI18n()

function onBack() {
  if (router.options.history.state.back) router.go(-1)
  else router.push({ name: 'dashboard' })
}
</script>

<template>
  <ui-button
    v-if="look === 'faceless'"
    icon-left="arrow-left"
    size="lg"
    variant="ghost"
    icon-only
    class="[--btn-text-color:var(--color-on-accent)]!"
    :sfx="{ tap_pre: 'ui.press', press: 'nav.page-back' }"
    @press="onBack"
  >
    {{ t('nav-bar.back-button') }}
  </ui-button>
  <ui-button
    v-else
    icon-left="arrow-left"
    size="lg"
    neutral
    icon-only
    :sfx="{ tap_pre: 'ui.press', press: 'nav.page-back' }"
    @press="onBack"
  >
    {{ t('nav-bar.back-button') }}
  </ui-button>
</template>
