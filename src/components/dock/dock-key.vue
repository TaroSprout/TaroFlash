<script setup lang="ts">
import { computed, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button.vue'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import type { DockKey, DockSlot } from './resolve'

type DockKeyProps = {
  dock_slot: DockSlot
  vertical?: boolean
}

const { dock_slot, vertical = false } = defineProps<DockKeyProps>()

const { t } = useI18n()

const button = useTemplateRef<ComponentPublicInstance>('button')
const more = useTemplateRef<ComponentPublicInstance>('more')

const dock_key = computed<DockKey | null>(() => {
  if (dock_slot.kind === 'key') return dock_slot.key
  if (dock_slot.kind === 'taro-phone')
    return { icon: 'mobile-phone', label: t('phone.launcher.title'), popover: 'taro-phone' }

  return null
})

const is_main = computed(() => dock_slot.kind === 'key' && !!dock_slot.main)

const menu_options = computed<DropdownOption[]>(() => {
  if (dock_slot.kind !== 'more') return []

  return dock_slot.items.map((item, index) => ({
    label: item.label,
    value: index,
    icon: item.icon,
    disabled: item.disabled
  }))
})

function onPress() {
  const key = dock_key.value
  const element = button.value?.$el as HTMLElement | undefined

  if (!key || !element || !('onPress' in key)) return

  key.onPress(element)
}

function onPick(option: DropdownOption) {
  if (dock_slot.kind !== 'more') return

  const item = dock_slot.items[option.value as number]
  const container = more.value?.$el as HTMLElement | undefined
  const more_key = container?.querySelector<HTMLElement>('[data-testid="dropdown-button__button"]')

  if (!item || !more_key || !('onPick' in item)) return

  item.onPick(more_key)
}
</script>

<template>
  <ui-dropdown-button
    v-if="dock_slot.kind === 'more'"
    ref="more"
    data-testid="dock-key__more"
    size="lg"
    trigger-only
    trigger-icon="more"
    :trigger-label="t('dock.more-key.label')"
    :options="menu_options"
    @select="onPick"
  />
  <ui-button
    v-else-if="dock_key"
    ref="button"
    data-testid="dock-key"
    size="lg"
    :icon-left="dock_key.icon"
    :icon-only="!is_main"
    :vertical="vertical && is_main"
    :neutral="!dock_key.palette"
    :data-palette="dock_key.palette"
    :disabled="dock_key.disabled"
    :loading="dock_key.loading"
    :aria-label="dock_key.aria_label ?? dock_key.label"
    :class="{ '[@media(height<450px)]:[&_.btn-label]:hidden': vertical && is_main }"
    @press="onPress"
  >
    {{ dock_key.label }}
    <span
      v-if="dock_key.badge !== undefined"
      data-testid="dock-key__badge"
      class="rounded-full px-2 bg-(--btn-text-color) text-(--btn-bg-color)"
    >
      {{ dock_key.badge }}
    </span>
  </ui-button>
</template>
