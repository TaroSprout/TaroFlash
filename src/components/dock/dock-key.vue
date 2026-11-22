<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import {
  openDockPopover,
  pressDockPopover,
  useDockKeyNames,
  type DockKey,
  type DockMenuItem,
  type DockSlot
} from '@/composables/dock'

type DockKeyProps = {
  dock_slot: DockSlot
  vertical?: boolean
}

const { dock_slot, vertical = false } = defineProps<DockKeyProps>()

const { t } = useI18n()
const anchor = useTemplateRef<HTMLElement>('anchor')
useDockKeyNames(popoverNames, anchor)

const dock_key = computed(dockKey)

const is_main = computed(() => dock_slot.kind === 'key' && !!dock_slot.main)

const is_icon_only = computed(() => vertical || !is_main.value || !!dock_key.value?.icon_only)

const is_vertical = computed(
  () => vertical && (is_main.value || dock_key.value?.badge !== undefined)
)

const is_badge_capped = computed(() => vertical && (dock_key.value?.badge ?? 0) > 99)

const badge_value = computed(() => (is_badge_capped.value ? 99 : dock_key.value?.badge))

const menu_options = computed<DropdownOption[]>(() => {
  if (dock_slot.kind !== 'more') return []

  return dock_slot.items.map((item, index) => ({
    label: item.label,
    value: index,
    icon: item.icon,
    disabled: item.disabled
  }))
})

function dockKey(): DockKey | null {
  if (dock_slot.kind === 'key') return dock_slot.key
  if (dock_slot.kind === 'taro-phone')
    return { icon: 'phone', label: t('phone.launcher.title'), popover: 'taro-phone' }

  return null
}

function popoverNames(): string[] {
  if (dock_slot.kind === 'more') return dock_slot.items.flatMap(menuItemPopover)

  const key = dockKey()

  return key && 'popover' in key ? [key.popover] : []
}

function menuItemPopover(item: DockMenuItem): string[] {
  return 'popover' in item ? [item.popover] : []
}

function onPress() {
  const key = dock_key.value

  if (!key) return
  if ('popover' in key) return pressDockPopover(key.popover, anchor.value)

  key.onPress(anchor.value)
}

function onPick(option: DropdownOption) {
  if (dock_slot.kind !== 'more') return

  const item = dock_slot.items[option.value as number]

  if (!item) return
  if ('popover' in item) return openDockPopover(item.popover, anchor.value)

  item.onPick(anchor.value)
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
      :icon-only="is_icon_only"
      :full-width="is_main && !vertical"
      :vertical="is_vertical"
      :neutral="!dock_key.palette"
      :data-palette="dock_key.palette"
      :disabled="dock_key.disabled"
      :loading="dock_key.loading"
      :badge="badge_value"
      :badge-overflow="is_badge_capped"
      :aria-label="dock_key.aria_label ?? dock_key.label"
      @press="onPress"
    >
      {{ dock_key.label }}
    </ui-button>
  </div>
</template>
