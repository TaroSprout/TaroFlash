<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import { mobileCardEditorKey } from './use-mobile-card-editor'

const { t } = useI18n()

const { saving, current, image_edit, moveCard, deleteCard } = inject(mobileCardEditorKey)!

function imageOptions(): DropdownOption[] {
  if (!current.value || !image_edit.can_upload.value) return []
  if (!image_edit.has_image.value) {
    return [
      { label: t('deck-view.mobile-editor.add-image'), value: 'image-add', icon: 'add-image' }
    ]
  }

  return [
    { label: t('deck-view.mobile-editor.replace-image'), value: 'image-add', icon: 'add-image' },
    {
      label: t('deck-view.mobile-editor.remove-image'),
      value: 'image-remove',
      icon: 'remove-image'
    }
  ]
}

const menu_options = computed<DropdownOption[]>(() => {
  const image = imageOptions()

  return [
    ...image,
    { label: t('deck-view.mobile-editor.move-card'), value: 'move', icon: 'move-item' },
    { label: t('deck-view.mobile-editor.delete-card'), value: 'delete', icon: 'delete' }
  ]
})

function onMenuSelect(option: DropdownOption) {
  if (option.value === 'image-add') image_edit.openPicker()
  else if (option.value === 'image-remove') image_edit.onRemove()
  else if (option.value === 'move') moveCard()
  else if (option.value === 'delete') deleteCard()
}
</script>

<template>
  <div data-testid="mobile-card-editor__header-end" class="flex items-center gap-2">
    <span v-if="saving" data-testid="mobile-card-editor__saving">
      {{ t('deck-view.mobile-editor.saving') }}
    </span>

    <ui-dropdown-button
      data-testid="mobile-card-editor__menu"
      trigger-only
      trigger-icon="pencil"
      variant="ghost"
      position="bottom-end"
      :options="menu_options"
      @select="onMenuSelect"
    />
  </div>
</template>
