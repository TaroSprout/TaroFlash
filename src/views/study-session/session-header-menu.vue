<script setup lang="ts">
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import { useDialogCardLane } from '@/components/layout-kit/dialog-card'
import type { Placement } from '@floating-ui/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type SessionHeaderMenuProps = {
  can_edit?: boolean
  ending?: boolean
}

const { can_edit = false, ending = false } = defineProps<SessionHeaderMenuProps>()

const emit = defineEmits<{
  (e: 'end'): void
  (e: 'edit'): void
  (e: 'move'): void
  (e: 'delete'): void
  (e: 'settings'): void
}>()

const { t } = useI18n()
const lane = useDialogCardLane()

const end_option = computed<DropdownOption>(() => ({
  label: t('study-session.flashcard.menu.end-button'),
  value: 'end',
  icon: 'stop'
}))

const card_options = computed<DropdownOption[]>(() => [
  {
    label: t('study-session.flashcard.menu.edit'),
    value: 'edit',
    icon: 'edit',
    disabled: !can_edit
  },
  {
    label: t('study-session.flashcard.menu.move'),
    value: 'move',
    icon: 'move-item',
    disabled: !can_edit
  },
  {
    label: t('study-session.flashcard.menu.delete'),
    value: 'delete',
    icon: 'delete',
    disabled: !can_edit
  },
  {
    label: t('study-session.flashcard.menu.settings'),
    value: 'settings',
    icon: 'screwdriver-wrench'
  }
])

const lane_fallbacks = computed<Placement[] | undefined>(() =>
  lane.active.value ? ['left-start', 'left-end', 'bottom-end'] : undefined
)

const menu_options = computed<DropdownOption[]>(() =>
  ending ? [end_option.value, ...card_options.value] : card_options.value
)

function onSelect(option: DropdownOption) {
  if (option.value === 'end') emit('end')
  if (option.value === 'edit') emit('edit')
  if (option.value === 'move') emit('move')
  if (option.value === 'delete') emit('delete')
  if (option.value === 'settings') emit('settings')
}
</script>

<template>
  <ui-dropdown-button
    v-if="ending"
    data-testid="session-header__menu"
    trigger-only
    trigger-icon="more"
    :trigger-label="t('study-session.flashcard.menu.trigger-label')"
    :position="lane.active.value ? 'left-start' : 'bottom-start'"
    :fallback-placements="lane_fallbacks"
    :options="menu_options"
    @select="onSelect"
  />
  <ui-dropdown-button
    v-else
    data-testid="session-header__menu"
    trigger-only
    trigger-icon="hammer"
    variant="ghost"
    :position="lane.active.value ? 'left-start' : 'bottom-end'"
    :fallback-placements="lane_fallbacks"
    :options="menu_options"
    @select="onSelect"
  />
</template>
