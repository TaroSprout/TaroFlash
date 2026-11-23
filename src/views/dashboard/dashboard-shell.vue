<script setup lang="ts">
defineSlots<{
  left(): unknown
  right(): unknown
}>()
</script>

<template>
  <div
    data-testid="dashboard-shell"
    class="grid grid-cols-[1fr] content-mxl:grid-cols-[345px_1fr] gap-x-15.5 gap-y-8 content-mxl:gap-y-0 pt-(--page-pt) pb-12 w-full max-w-229 mx-auto side-dock:max-w-none side-dock:mx-0 content-mxl:max-w-none content-mxl:mx-0"
  >
    <div
      data-testid="dashboard-shell__left-column"
      class="flex justify-center content-xs:justify-start content-mxl:flex-col gap-6 self-start content-mxl:sticky content-mxl:top-[calc(var(--header-height)+--spacing(6))]"
    >
      <slot name="left" />
    </div>

    <div
      data-testid="dashboard-shell__right-column"
      class="flex flex-col gap-y-13 min-w-0 content-mxl:[--edge-bleed-start:0px]"
    >
      <slot name="right" />
    </div>
  </div>
</template>
