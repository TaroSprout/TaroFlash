<script setup lang="ts">
import SidebarLayout from '@/components/layout-kit/sidebar-layout.vue'

defineSlots<{
  left(): unknown
  right(): unknown
}>()
</script>

<template>
  <sidebar-layout
    data-testid="dashboard-shell"
    class="pt-(--page-pt) pb-12 w-full max-w-229 mx-auto side-dock:max-w-none side-dock:mx-0 content-msm:max-w-none content-msm:mx-0"
  >
    <template #sidebar>
      <div
        data-testid="dashboard-shell__left-column"
        class="flex justify-center content-xs:justify-start content-msm:flex-col gap-6"
      >
        <slot name="left" />
      </div>
    </template>

    <template #main>
      <div
        data-testid="dashboard-shell__right-column"
        class="flex flex-col gap-y-13 content-msm:[--edge-bleed-start:0px]"
      >
        <slot name="right" />
      </div>
    </template>
  </sidebar-layout>
</template>
