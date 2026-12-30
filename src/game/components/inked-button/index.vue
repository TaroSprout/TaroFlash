<script setup lang="ts">
import { emitSfx } from '@/sfx/bus'
import flourish from './flourish.svg?url'

type InkedButtonProps = {
  label: string
}

const { label } = defineProps<InkedButtonProps>()

const emit = defineEmits<{ press: [] }>()

function press() {
  emitSfx('ui.press')
  emit('press')
}
</script>

<template>
  <button
    type="button"
    data-testid="inked-button"
    class="flex h-11 cursor-pointer items-center gap-[18.8px] outline-none transition-[filter] duration-150 ease-out tap:drop-shadow-inked-glow active:drop-shadow-inked-glow"
    @click="press"
  >
    <img :src="flourish" alt="" draggable="false" class="h-[27.53px] w-[85.18px] shrink-0" />
    <span
      data-testid="inked-button__label"
      class="font-display text-[23px] leading-[normal] whitespace-nowrap text-inked-word"
    >
      {{ label }}
    </span>
    <img
      :src="flourish"
      alt=""
      draggable="false"
      class="h-[27.53px] w-[85.18px] shrink-0 -scale-x-100"
    />
  </button>
</template>
