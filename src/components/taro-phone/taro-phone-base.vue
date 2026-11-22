<script setup lang="ts">
import AppLauncher from '@/components/taro-phone/app-launcher.vue'
import UiButton from '@/components/ui-kit/button/index.vue'

const emit = defineEmits<{
  (e: 'close'): void
}>()
</script>

<template>
  <div
    data-testid="phone"
    data-station="window"
    class="pointer-events-auto w-60 aspect-120/179 min-h-0 max-h-(--screen-fit-max-h) bg-surface bevel-sm rounded-16 group/phone"
  >
    <div data-testid="phone__body" class="relative h-full">
      <ui-button
        data-testid="phone__close"
        neutral
        class="absolute! top-0 right-0 shadow-xs z-10"
        icon-left="close"
        icon-only
        size="lg"
        @press="emit('close')"
      />

      <div data-testid="phone__screen" class="h-full overflow-y-auto">
        <app-launcher />
      </div>
    </div>
  </div>
</template>
