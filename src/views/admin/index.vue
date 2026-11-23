<script setup lang="ts">
import { computed, provide, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import PagedWindow, {
  type PagedWindowGroup,
  type Page
} from '@/components/layout-kit/paged-window/index.vue'
import type { WindowLayout } from '@/components/layout-kit/paged-window'
import PalettePage from './color-page/palette-page.vue'
import RolesPage from './color-page/roles-page.vue'
import { colorTunerKey, useColorTuner } from './color-page/use-color-tuner'
import FeedbackPage from './feedback-page/index.vue'
import CapabilitiesPage from './capabilities-page/index.vue'
import { useCan } from '@/composables/can'
import { emitSfx } from '@/sfx/bus'

const { t } = useI18n()
const { manageCapabilities } = useCan()

// Reactive rather than a plain array: the capabilities entry only shows for an
// admin, and manageCapabilities can change under the same modal instance.
const pages = computed<Page[]>(() => [
  { value: 'feedback', icon: 'megaphone', label: t('admin.page.feedback') },
  ...(manageCapabilities.value
    ? [{ value: 'capabilities', icon: 'keyhole', label: t('admin.page.capabilities') }]
    : []),
  { value: 'palette', icon: 'paint-brush', label: t('admin.page.palette') },
  { value: 'roles', icon: 'design-services', label: t('admin.page.roles') }
])

// The tuner lives above the pages that read it, so switching between palette and roles keeps one
// undo history rather than two.
provide(colorTunerKey, useColorTuner())

const active_page = ref<string | null>(null)

const pager = useTemplateRef<{ layout_mode: WindowLayout }>('pager')

const groups = computed<PagedWindowGroup[]>(() => [
  {
    key: 'admin',
    heading: t('admin.index.pages-heading'),
    entries: pages.value.map((page) => page.value)
  }
])

const layout_mode = computed<WindowLayout>(() => pager.value?.layout_mode ?? 'phone')

function onBack() {
  emitSfx('ui.press')
  active_page.value = null
}
</script>

<template>
  <paged-window
    ref="pager"
    data-testid="admin-container"
    data-palette="blue"
    :data-layout="layout_mode"
    :class="[
      layout_mode === 'desktop' ? 'w-268!' : 'w-full! max-w-240',
      layout_mode !== 'phone' && 'h-205 min-h-205'
    ]"
    :title="t('admin.header.title')"
    :pages="pages"
    :groups="groups"
    phone_below="208"
    sidebar_above="272"
    scroll_body
    v-model:active="active_page"
    @back="onBack"
  >
    <template #default="{ displayed_page }">
      <palette-page v-if="displayed_page === 'palette'" />
      <roles-page v-else-if="displayed_page === 'roles'" />
      <capabilities-page v-else-if="displayed_page === 'capabilities'" />
      <feedback-page v-else />
    </template>
  </paged-window>
</template>
