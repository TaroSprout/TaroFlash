<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { SfxOptions } from '@/sfx/roles'
import uid from '@/utils/uid'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import type { Page } from './index.vue'

type SidebarTabsProps = {
  pages: Page[]
  displayed_page: string
  panel_id: string
  sfx?: SfxOptions
}

const { pages, displayed_page, panel_id, sfx = {} } = defineProps<SidebarTabsProps>()

const emit = defineEmits<{
  close: []
  select: [value: string]
}>()

const { t } = useI18n()

const page_id_prefix = `paged-window__page--${uid()}--`

function pageId(value: string) {
  return `${page_id_prefix}${value}`
}
</script>

<template>
  <div
    data-testid="paged-window__sidebar"
    data-station="panel"
    class="flex flex-col gap-10 p-4.5 shrink-0 bg-surface rounded-l-8 overlay-downgrade:rounded-bl-none"
  >
    <ui-button
      data-testid="paged-window__close-button"
      icon-left="close"
      icon-only
      :aria-label="t('app-window.close-label')"
      @press="emit('close')"
    />

    <div
      data-testid="paged-window__tabs"
      role="tablist"
      aria-orientation="vertical"
      class="flex flex-col gap-2"
    >
      <button
        v-for="page in pages"
        :id="pageId(page.value)"
        :key="page.value"
        type="button"
        role="tab"
        data-testid="paged-window__tab"
        :aria-selected="page.value === displayed_page"
        :aria-controls="panel_id"
        :tabindex="page.value === displayed_page ? 0 : -1"
        :data-active="page.value === displayed_page"
        :data-palette="page.danger ? 'danger' : undefined"
        :class="[
          'text-left py-3 px-4 rounded-4 flex items-center gap-3 cursor-pointer data-[active=false]:hover:[&_svg]:scale-120 data-[active=false]:hover:[&_svg]:rotate-6 [&_svg]:transition-transform [&_svg]:duration-75 focus:outline-none',
          page.danger
            ? 'text-(--color-accent-text) hover:bg-(--color-accent)/10 data-[active=true]:bg-(--color-accent) data-[active=true]:text-(--color-on-accent)'
            : 'text-ink data-[active=true]:bg-(--color-accent) data-[active=true]:text-(--color-on-accent) hover:bg-(--color-raised) hover:text-(--color-ink)'
        ]"
        v-sfx="page.value === displayed_page ? {} : { hover: sfx.hover ?? 'ui.hover' }"
        @click="emit('select', page.value)"
      >
        <ui-icon v-if="page.icon" :src="page.icon" class="w-6 h-6" />
        {{ page.label }}
      </button>
    </div>
  </div>
</template>
