<script setup lang="ts" generic="T extends string">
import { computed } from 'vue'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import type { ButtonProps } from '@/components/ui-kit/button/index.vue'
import { emitSfx } from '@/sfx/bus'

defineOptions({ inheritAttrs: false })

type SelectMenuOption = {
  value: T
  label: string
}

type SelectMenuProps = Pick<ButtonProps, 'size'> & {
  options: SelectMenuOption[]
  modelValue: T
}

const { options, modelValue, size = 'base' } = defineProps<SelectMenuProps>()

const emit = defineEmits<{
  'update:modelValue': [value: T]
}>()

const current_label = computed(() => options.find((o) => o.value === modelValue)?.label ?? '')

function onSelect(option: DropdownOption) {
  const value = option.value as T

  emitSfx(value === modelValue ? 'ui.deselect' : 'ui.select')
  emit('update:modelValue', value)
}
</script>

<template>
  <ui-dropdown-button
    data-testid="ui-select-menu"
    open-on-trigger
    full-width
    :size="size"
    :options="options"
    v-bind="$attrs"
    @select="onSelect"
  >
    <span data-testid="ui-select-menu__label">{{ current_label }}</span>
  </ui-dropdown-button>
</template>
