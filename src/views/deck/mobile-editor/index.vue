<script setup lang="ts">
import { computed, onUnmounted, provide } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import {
  DialogCardClose,
  DialogCardHeader,
  DialogCardToolbar
} from '@/components/layout-kit/dialog-card'
import EditorHeader from './editor-header.vue'
import EditorStage from './editor-stage.vue'
import EditorControls from './editor-controls.vue'
import { mobileCardEditorKey } from './mobile-card-editor-key'
import type { MobileCardEditor } from './use-mobile-card-editor'

type MobileEditorProps = {
  api: MobileCardEditor
}

const { api } = defineProps<MobileEditorProps>()

const { t } = useI18n()

provide(mobileCardEditorKey, api)

const { index, cards, onClosed } = api

const position = computed(() => ({ index: index.value + 1, total: cards.value.length }))
const title = computed(() => t('deck-view.mobile-editor.position', position.value))

onUnmounted(() => onClosed())
</script>

<template>
  <dialog-card
    data-testid="mobile-card-editor"
    size="lg"
    class="bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)"
  >
    <dialog-card-header :title="title">
      <template #start>
        <dialog-card-close :label="t('deck-view.mobile-editor.done-button')" />
      </template>

      <template #end>
        <editor-header />
      </template>
    </dialog-card-header>

    <editor-stage class="self-center" />

    <dialog-card-toolbar>
      <editor-controls />
    </dialog-card-toolbar>
  </dialog-card>
</template>
