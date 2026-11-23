<script setup lang="ts">
defineSlots<{
  sidebar(): unknown
  main(): unknown
}>()
</script>

<template>
  <div
    data-testid="sidebar-layout"
    class="flex flex-col gap-10 content-msm:grid content-msm:grid-cols-[var(--card-w-md)_minmax(0,1fr)] content-msm:items-start content-msm:gap-6"
  >
    <div
      data-testid="sidebar-layout__sidebar"
      class="w-full content-msm:sticky content-msm:top-[calc(var(--header-height)+--spacing(6))] content-msm:transform-[translateZ(0)]"
    >
      <slot name="sidebar" />
    </div>

    <div data-testid="sidebar-layout__main" class="w-full min-w-0">
      <slot name="main" />
    </div>
  </div>
</template>
