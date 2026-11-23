<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DashboardActionsPanelShell from './shell.vue'
import { MemberPolaroid, memberCoverBindings } from '@/components/member'
import FieldRow from '@/components/layout-kit/field-row.vue'
import { useMemberStore } from '@/stores/member'
import { openModal } from '@/overlay'
import { totalDueCardCount } from '@/utils/deck/due'

type DashboardActionsPanelProps = {
  due_decks: Deck[]
  deck_count: number
}

const { due_decks, deck_count } = defineProps<DashboardActionsPanelProps>()

const { t } = useI18n()
const member_store = useMemberStore()

const root_bindings = computed(() => memberCoverBindings(member_store.cover))
const due_card_count = computed(() => totalDueCardCount(due_decks))

function onOpenSettings() {
  openModal('settings')
}
</script>

<template>
  <dashboard-actions-panel-shell
    data-testid="dashboard-actions-panel"
    v-bind="root_bindings"
    class="bg-(--color-accent)"
    body_class="bg-surface"
  >
    <template #polaroid>
      <div
        data-testid="dashboard-actions-panel__polaroid"
        class="group absolute top-1 -left-1 z-10 cursor-pointer"
        v-sfx="{ hover: 'ui.hover' }"
        @click="onOpenSettings"
      >
        <member-polaroid :avatar="member_store.cover.avatar" size="sm" interactive />
      </div>
    </template>

    <template #header>
      <span
        data-testid="dashboard-actions-panel__header"
        class="text-(--color-on-accent) block text-3xl font-semibold truncate"
        :title="member_store.display_name || undefined"
      >
        {{ member_store.display_name || t('member-badge.name-placeholder') }}
      </span>
    </template>

    <template #body>
      <div data-testid="dashboard-actions-panel__stats" class="flex flex-col gap-3 text-lg">
        <field-row
          data-testid="dashboard-actions-panel__deck-count"
          icon="card-deck"
          :label="t('dashboard.actions-panel.deck-count-label')"
        >
          <span class="text-ink text-2xl font-semibold">{{ deck_count }}</span>
        </field-row>

        <field-row
          data-testid="dashboard-actions-panel__due-count"
          icon="book-flip-page"
          :label="t('dashboard.actions-panel.due-count-label')"
        >
          <span class="text-ink text-2xl font-semibold">{{ due_card_count }}</span>
        </field-row>
      </div>
    </template>
  </dashboard-actions-panel-shell>
</template>
