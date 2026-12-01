<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import RatingButtons from './session-studying/rating-buttons/index.vue'
import StudyFlipDoneFooter from './study-flip-done-footer.vue'
import SummaryBulkActionsBar from './session-summary/bulk-actions-bar.vue'
import { toolbarSwap } from '@/utils/animations/toolbar-swap'
import { useStudySessionContext } from './composables/study-session-context'
import { useInjectedSessionPrefs } from './composables/session-prefs'
import type { SessionIntent } from './session-inputs'

const { chrome, dispatch } = useStudySessionContext()
const { toolbar_variant } = chrome
const { is_default, resetToDefaults } = useInjectedSessionPrefs()

const { t } = useI18n()

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}
</script>

<template>
  <div class="relative w-full">
    <Transition :css="false" @enter="toolbarSwap.onEnter" @leave="toolbarSwap.onLeave">
      <rating-buttons v-if="toolbar_variant === 'rating'" key="rating" class="mx-auto max-w-117" />
      <study-flip-done-footer
        v-else-if="toolbar_variant === 'edit'"
        key="edit"
        @flip="intend({ kind: 'flip' })"
        @done="intend({ kind: 'stop-edit' })"
      />
      <ui-button
        v-else-if="toolbar_variant === 'settings-reset'"
        key="settings-reset"
        neutral
        data-testid="session-settings__reset"
        icon-left="refresh"
        full-width
        size="xl"
        class="mx-auto max-w-95"
        :disabled="is_default"
        :sfx="{ press: 'ui.press' }"
        @press="resetToDefaults"
      >
        {{ t('study-session.settings.reset-button') }}
      </ui-button>
      <study-flip-done-footer
        v-else-if="toolbar_variant === 'summary-edit'"
        key="summary-edit"
        @flip="intend({ kind: 'flip' })"
        @done="intend({ kind: 'stop-edit' })"
      />
      <summary-bulk-actions-bar v-else-if="toolbar_variant === 'bulk'" key="bulk" />
      <ui-button
        v-else-if="toolbar_variant === 'category-close'"
        key="category-close"
        neutral
        data-testid="session-summary-category__close"
        full-width
        size="xl"
        class="mx-auto max-w-95"
        :sfx="{ press: 'nav.page-forward' }"
        @press="intend({ kind: 'exit' })"
      >
        {{ t('session-summary.close-button') }}
      </ui-button>
      <ui-button
        v-else-if="toolbar_variant === 'summary-close'"
        key="summary-close"
        neutral
        data-testid="session-summary__close"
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
