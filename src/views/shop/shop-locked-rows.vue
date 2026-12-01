<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'

const LOCKED_ROW_COUNT = 7
</script>

<template>
  <div data-testid="shop-locked-rows" aria-hidden="true" class="relative flex flex-col gap-2">
    <div data-testid="shop-locked-rows__rows" class="flex flex-col gap-2 blur-[2px]">
      <div
        v-for="row in LOCKED_ROW_COUNT"
        :key="row"
        data-testid="shop-locked-rows__row"
        class="flex h-12 items-center gap-3 rounded-1_5 bg-raised px-3 opacity-50"
      >
        <div
          data-testid="shop-locked-rows__tile"
          class="size-8.5 shrink-0 rounded-2_5 bg-raised-shade"
        />
        <div data-testid="shop-locked-rows__name" class="h-2.5 w-23 rounded-full bg-raised-shade" />
        <div
          data-testid="shop-locked-rows__price"
          class="ml-auto h-2.5 w-6.5 rounded-full bg-raised-shade"
        />
      </div>
    </div>
    <ui-icon
      src="lock"
      class="absolute top-1/2 left-1/2 size-21 -translate-1/2 text-(--color-on-accent)"
    />
  </div>
</template>
