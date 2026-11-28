<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import { useLayerContext } from '@/overlay'
import type { SfxOptions } from '@/sfx/roles'

type DialogCardCloseProps = {
  sfx?: SfxOptions
  label?: string
  disabled?: boolean
}

const { sfx = {}, label, disabled = false } = defineProps<DialogCardCloseProps>()

const { t } = useI18n()

const { dismiss } = useLayerContext()
</script>

<template>
  <ui-button
    neutral
    data-testid="dialog-card__close"
    icon-left="close"
    icon-only
    rounded-full
    :sfx="{ press: sfx.close ?? 'dialog.close' }"
    :disabled="disabled"
    @press="dismiss()"
  >
    {{ label ?? t('dialog-card.close-label') }}
  </ui-button>
</template>
