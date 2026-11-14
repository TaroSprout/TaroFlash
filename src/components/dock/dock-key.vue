<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button.vue'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import type { DockKey, DockMenuItem, DockSlot } from './resolve'
import { openDockPopover, pressDockPopover, useDockKeyNames } from './popovers'

type DockKeyProps = {
  dock_slot: DockSlot
  vertical?: boolean
}

const { dock_slot, vertical = false } = defineProps<DockKeyProps>()

const { t } = useI18n()
const anchor = useTemplateRef<HTMLElement>('anchor')

const dock_key = computed<DockKey | null>(() => {
  if (dock_slot.kind === 'key') return dock_slot.key
  if (dock_slot.kind === 'taro-phone')
    return { icon: 'phone', label: t('phone.launcher.title'), popover: 'taro-phone' }

  return null
})

const is_main = computed(() => dock_slot.kind === 'key' && !!dock_slot.main)

const is_vertical = computed(() => vertical && is_main.value && !dock_key.value?.icon_only)

const menu_options = computed<DropdownOption[]>(() => {
  if (dock_slot.kind !== 'more') return []

  return dock_slot.items.map((item, index) => ({
    label: item.label,
    value: index,
    icon: item.icon,
    disabled: item.disabled
  }))
})

const popover_names = computed(() => {
  if (dock_slot.kind === 'more') return dock_slot.items.flatMap(menuItemPopover)

  const key = dock_key.value

  return key && 'popover' in key ? [key.popover] : []
})

useDockKeyNames(() => popover_names.value, anchor)

function menuItemPopover(item: DockMenuItem): string[] {
  return 'popover' in item ? [item.popover] : []
}

function onPress() {
  const key = dock_key.value

  if (!key) return
  if ('popover' in key) return pressDockPopover(key.popover, anchor.value)

  key.onPress()
}

function onPick(option: DropdownOption) {
  if (dock_slot.kind !== 'more') return

  const item = dock_slot.items[option.value as number]

  if (!item) return
  if ('popover' in item) return openDockPopover(item.popover, anchor.value)

  item.onPick()
}
</script>

<template>
  <div ref="anchor" data-testid="dock-key__anchor" class="flex">
    <ui-dropdown-button
      v-if="dock_slot.kind === 'more'"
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
      data-testid="dock-key"
      size="lg"
      :icon-left="dock_key.icon"
      :icon-only="!is_main || dock_key.icon_only"
      :vertical="is_vertical"
      :neutral="!dock_key.palette"
      :data-palette="dock_key.palette"
      :disabled="dock_key.disabled"
      :loading="dock_key.loading"
      :badge="dock_key.badge"
      :aria-label="dock_key.aria_label ?? dock_key.label"
      :class="{ '[@media(height<450px)]:[&_.btn-label]:hidden': is_vertical }"
      @press="onPress"
    >
      {{ dock_key.label }}
    </ui-button>
  </div>
</template>
