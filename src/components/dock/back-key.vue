<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button.vue'
import { useMediaQuery } from '@/composables/ui/media-query'

type BackKeyProps = {
  look?: 'inverted' | 'faceless' | 'solid'
}

const { look = 'inverted' } = defineProps<BackKeyProps>()

const router = useRouter()
const { t } = useI18n()

const is_narrow = useMediaQuery('not all and (min-width: 640px)')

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
    v-else-if="look === 'solid'"
    icon-left="arrow-left"
    size="lg"
    neutral
    icon-only
    :sfx="{ tap_pre: 'ui.press', press: 'nav.page-back' }"
    @press="onBack"
  >
    {{ t('nav-bar.back-button') }}
  </ui-button>
  <ui-button
    v-else
    icon-left="arrow-left"
    size="sm"
    :icon-only="!is_narrow"
    class="[--btn-bg-color:var(--color-on-accent)]! [--btn-text-color:var(--color-accent)]!"
    :sfx="{ tap_pre: 'ui.press', press: 'nav.page-back' }"
    @press="onBack"
  >
    {{ t('nav-bar.back-button') }}
  </ui-button>
</template>
