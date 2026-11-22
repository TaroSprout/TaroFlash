<script setup lang="ts">
import { inject } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsAside from './settings-aside.vue'
import { useAvatarPicker } from './use-avatar-picker'
import { memberEditorKey } from '@/composables/member'
import { windowLayoutKey } from '@/components/layout-kit/paged-window'
import { MemberCard } from '@/components/member'
import UiPinnedCard from '@/components/ui-kit/pinned-card.vue'

const { t } = useI18n()
const editor = inject(memberEditorKey)!
const layout_mode = inject(windowLayoutKey)
const { onEditAvatar } = useAvatarPicker(editor)
</script>

<template>
  <div data-testid="settings__rail" class="flex flex-1 flex-col items-end gap-8 pb-8">
    <div data-testid="settings__pinned-preview" class="pt-6 pr-(--window-px)">
      <ui-pinned-card data-testid="settings__pinned-preview-inner">
        <member-card
          :created-at="editor.created_at.value"
          :display-name="editor.draft.display_name"
          :card-comment="editor.draft.description"
          :card-title="t('settings.preview.title-fallback')"
          :cover="editor.draft.cover_config"
          editable
          @edit-avatar="onEditAvatar"
        />
      </ui-pinned-card>
    </div>

    <settings-aside
      data-testid="settings__aside"
      class="mt-auto"
      :class="layout_mode === 'tablet' ? 'w-110 pl-10 pr-26' : 'w-100 pl-8 pr-16'"
    />
  </div>
</template>
