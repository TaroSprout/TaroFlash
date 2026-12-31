<script setup lang="ts">
import { computed } from 'vue'
import { BOX_LOOKS } from './looks'
import { CARVED_MARK, DIVIDER } from './tray-drawings'

type DividerNameProps = {
  name: string
  top: number
}

const { name, top } = defineProps<DividerNameProps>()

const place = computed(() => ({
  top: `${top + DIVIDER.name_middle - BOX_LOOKS.opened.wood.y}px`,
  gap: `${DIVIDER.name_gap}px`
}))
</script>

<template>
  <div class="absolute inset-x-0 flex -translate-y-1/2 items-center justify-center" :style="place">
    <svg
      viewBox="0 0 22 5.2"
      width="22"
      height="5.2"
      aria-hidden="true"
      class="shrink-0 -scale-x-100"
    >
      <path :d="CARVED_MARK" class="fill-(--box-inside)" />
    </svg>
    <p
      data-testid="box__divider-name"
      class="font-display leading-none whitespace-nowrap text-(--box-inside)"
      :style="{ fontSize: `${DIVIDER.name_size}px` }"
    >
      {{ name }}
    </p>
    <svg viewBox="0 0 22 5.2" width="22" height="5.2" aria-hidden="true" class="shrink-0">
      <path :d="CARVED_MARK" class="fill-(--box-inside)" />
    </svg>
  </div>
</template>
