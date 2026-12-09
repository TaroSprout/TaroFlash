<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import StudyFlipDoneFooter from './study-flip-done-footer.vue'
import SummaryBulkActionsBar from './session-summary/bulk-actions-bar.vue'
import { toolbarSwap } from '@/utils/animations/toolbar-swap'
import { useStudySessionContext } from './composables/study-session-context'
import type { SessionIntent } from './session-inputs'

const { view, chrome, dispatch } = useStudySessionContext()
const { loading, can_start } = view
const { chrome_screen } = chrome

const { t } = useI18n()

const toolbar = computed(() => chrome_screen.value.toolbar)
const toolbar_key = computed(() => `${chrome_screen.value.pane}:${chrome_screen.value.toolbar}`)

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}
</script>

<template>
  <div class="relative w-full">
    <Transition :css="false" @enter="toolbarSwap.onEnter" @leave="toolbarSwap.onLeave">
      <ui-button
        v-if="toolbar === 'deal'"
        :key="toolbar_key"
        data-testid="session-toolbar__deal-hand"
        data-palette="purple"
        icon-left="triangle-eye"
        size="xl"
        full-width
        class="mx-auto max-w-63"
        :loading="loading"
        :disabled="!can_start"
        :sfx="{ press: 'hand.deal' }"
        @press="intend({ kind: 'deal' })"
      >
        {{ t('study-session.round.deal-hand-button') }}
      </ui-button>
      <ui-button
        v-else-if="toolbar === 'begin'"
        :key="toolbar_key"
        data-testid="session-toolbar__begin"
        data-palette="purple"
        icon-left="play"
        size="xl"
        full-width
        class="mx-auto max-w-63"
        :loading="loading"
        :disabled="!can_start"
        :sfx="{ press: 'ui.press' }"
        @press="intend({ kind: 'start' })"
      >
        {{ t('study-session.hand.begin-button') }}
      </ui-button>
      <study-flip-done-footer
        v-else-if="toolbar === 'flip-done'"
        :key="toolbar_key"
        @flip="intend({ kind: 'flip' })"
        @done="intend({ kind: 'stop-edit' })"
      />
      <summary-bulk-actions-bar v-else-if="toolbar === 'bulk'" :key="toolbar_key" />
      <ui-button
        v-else-if="toolbar === 'close'"
        :key="toolbar_key"
        neutral
        data-testid="session-toolbar__close"
        full-width
        size="xl"
        class="mx-auto max-w-95"
        :sfx="{ press: 'nav.page-forward' }"
        @press="intend({ kind: 'exit' })"
      >
        {{ t('session-summary.close-button') }}
      </ui-button>
    </Transition>
  </div>
</template>
