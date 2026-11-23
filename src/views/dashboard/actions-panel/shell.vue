<script setup lang="ts">
type DashboardActionsPanelShellProps = {
  body_class?: string
}

const { body_class = '' } = defineProps<DashboardActionsPanelShellProps>()

defineSlots<{
  polaroid(): unknown
  header(): unknown
  body(): unknown
}>()
</script>

<template>
  <div class="rounded-8 relative flex flex-col w-full max-w-86.25 shrink-0">
    <slot name="polaroid" />

    <div data-testid="dashboard-actions-panel-shell__header" class="p-5 pl-28">
      <slot name="header" />
    </div>

    <div
      data-testid="dashboard-actions-panel-shell__body"
      data-station="panel"
      class="cloud-top-[40px] rounded-b-8 flex flex-col gap-6 px-6 pt-16 pb-8 h-full max-content-msm:justify-end"
      :class="body_class"
    >
      <slot name="body" />
    </div>
  </div>
</template>
