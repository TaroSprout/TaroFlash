<script setup lang="ts">
import { computed, provide, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import AppWindow, { type AppWindowProps } from '@/components/layout-kit/app-window/index.vue'
import DirectoryPage, { type DirectoryPageGroup } from './directory-page.vue'
import SidebarTabs from './sidebar-tabs.vue'
import { useWindowLayout, windowLayoutKey } from './layout'
import { usePageTransition } from './page-transition'
import type { OptionsPanelEntry } from '@/components/ui-kit/options-panel/index.vue'
import { emitSfx } from '@/sfx/bus'
import type { SfxOptions } from '@/sfx/roles'
import { useLayerContext, type SpacingPoint } from '@/overlay'
import uid from '@/utils/uid'

export type Page = {
  label: string
  value: string
  icon?: string
  danger?: boolean
  /** Whether this page appears as a sidebar entry on desktop; defaults to true, set false for pages only reachable via the directory or an aside affordance. */
  sidebar?: boolean
}

export type PagedWindowGroup = {
  key: string
  heading: string
  entries: string[]
}

type PagedWindowFrameProps = Pick<
  AppWindowProps,
  'pattern_config' | 'title' | 'header_border' | 'show_close_button' | 'scroll_body' | 'span_rail'
>

export type PagedWindowProps = PagedWindowFrameProps & {
  pages?: Page[]
  groups?: PagedWindowGroup[]
  phone_below: SpacingPoint
  sidebar_above: SpacingPoint
  between?: () => void | Promise<void>
  sfx?: SfxOptions
  /** Stretches the page column to the full content height instead of sizing to its content, so a page can pin its own footer to the bottom. Off by default. */
  stretch_page?: boolean
}

const DIRECTORY = 'directory'

const {
  pages,
  groups,
  title,
  pattern_config,
  show_close_button = true,
  header_border = 'wave',
  scroll_body = false,
  span_rail = false,
  phone_below,
  sidebar_above,
  between,
  sfx = {},
  stretch_page = false
} = defineProps<PagedWindowProps>()

const { t } = useI18n()

const { dismiss } = useLayerContext()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'back'): void
  (e: 'select', value: string): void
  (e: 'reselect', value: string): void
}>()

defineSlots<{
  default(props: { displayed_page: string }): any
  rail(): any
  header(): any
  'header-content'(): any
  'directory-footer'(): any
}>()

const active = defineModel<string | null>('active', { default: null })

const { layout_mode, window_px } = useWindowLayout({ phone_below, sidebar_above })
provide(windowLayoutKey, layout_mode)

const outlet = useTemplateRef<HTMLElement>('outlet')
const { nav_direction, onPageEnter, onPageLeave } = usePageTransition(layout_mode, outlet, {
  between: () => between?.()
})

const panel_id = `paged-window__panel--${uid()}`

const has_sidebar = computed(() => layout_mode.value === 'desktop')
const sidebar_pages = computed(() => (pages ?? []).filter((page) => page.sidebar !== false))
const has_pages = computed(() => sidebar_pages.value.length > 0)

const displayed_page = computed(() => {
  if (active.value !== null) return active.value

  return layout_mode.value === 'desktop' ? (sidebar_pages.value[0]?.value ?? DIRECTORY) : DIRECTORY
})

const page_by_value = computed(() => new Map((pages ?? []).map((page) => [page.value, page])))

const directory_groups = computed<DirectoryPageGroup[]>(() =>
  (groups ?? []).map((group) => ({
    key: group.key,
    heading: group.heading,
    entries: group.entries.map((value) => toEntry(value))
  }))
)

/** Shows on phone/tablet (no sidebar), doubling as a back affordance once a page is open; desktop navigates via the sidebar's own close button instead. */
const window_close_button = computed(
  () => (!has_pages.value || !has_sidebar.value) && show_close_button
)
const back_mode = computed(() => active.value !== null && !has_sidebar.value)

/** How far in from the window's end edge a page's content stops — its own horizontal padding, floored so the scrollbar still has clear air. */
const content_inset_class = computed(() =>
  layout_mode.value === 'phone'
    ? '[--scroll-content-inset:0.625rem]'
    : '[--scroll-content-inset:max(var(--window-px),3rem)]'
)

defineExpose({ layout_mode, displayed_page, has_sidebar })

function toEntry(value: string): OptionsPanelEntry {
  const page = page_by_value.value.get(value)
  return { value, label: page?.label ?? value, icon: page?.icon, danger: page?.danger }
}

function onFrameClose() {
  if (!back_mode.value) return dismiss()

  nav_direction.value = 'back'
  emit('back')
}

function selectPage(value: string) {
  if (value === displayed_page.value) {
    if (sfx.reselect !== false) emitSfx(sfx.reselect ?? 'ui.deselect')
    emit('reselect', value)
    return
  }

  if (sfx.select !== false) emitSfx(sfx.select ?? 'ui.press')
  nav_direction.value = 'forward'
  active.value = value
  emit('select', value)
}

function onDirectoryNavigate(value: string) {
  nav_direction.value = 'forward'
  active.value = value
}
</script>

<template>
  <app-window
    :title="title"
    :pattern_config="pattern_config"
    :show_close_button="window_close_button"
    :close_label="back_mode ? t('paged-window.back-label') : undefined"
    :close_icon="back_mode ? 'arrow-back' : 'close'"
    :header_border="header_border"
    :scroll_body="scroll_body"
    :span_rail="span_rail"
    :window_px="window_px"
    :class="content_inset_class"
    @close="onFrameClose"
  >
    <template v-if="$slots.rail" #rail><slot name="rail"></slot></template>
    <template v-if="$slots.header" #header><slot name="header"></slot></template>
    <template v-if="$slots['header-content']" #header-content>
      <slot name="header-content"></slot>
    </template>

    <template v-if="has_sidebar" #sidebar>
      <sidebar-tabs
        :pages="sidebar_pages"
        :displayed_page="displayed_page"
        :panel_id="panel_id"
        :sfx="sfx"
        @close="dismiss()"
        @select="selectPage"
      />
    </template>

    <div
      data-testid="paged-window__content-row"
      :data-stretch="stretch_page"
      class="flex"
      :class="[stretch_page ? 'items-stretch' : 'items-start', !scroll_body && 'h-full']"
    >
      <div
        data-testid="paged-window__page-column"
        class="relative flex flex-1 flex-col min-w-0"
        :class="layout_mode !== 'phone' && !scroll_body && 'max-h-full'"
      >
        <div
          :id="panel_id"
          ref="outlet"
          data-testid="paged-window__main"
          role="tabpanel"
          :class="[
            'flex flex-col gap-4 w-full',
            layout_mode === 'phone'
              ? 'mx-auto overflow-hidden'
              : 'pl-(--window-px) pr-[var(--scroll-content-pad-end,var(--window-px))]',
            layout_mode === 'phone' &&
              (scroll_body
                ? 'max-w-116 pl-2.5 pr-(--scroll-content-pad-end) pt-3'
                : 'max-w-111 pt-0.5'),
            layout_mode !== 'phone' && !scroll_body && 'min-h-0 flex-1 pb-8'
          ]"
        >
          <transition :css="false" mode="out-in" @leave="onPageLeave" @enter="onPageEnter">
            <directory-page
              v-if="displayed_page === DIRECTORY"
              key="directory"
              :groups="directory_groups"
              @navigate="onDirectoryNavigate"
            >
              <template v-if="$slots['directory-footer']" #footer>
                <slot name="directory-footer"></slot>
              </template>
            </directory-page>

            <div
              v-else
              :key="displayed_page"
              data-testid="paged-window__page"
              :data-stretch="stretch_page"
              class="w-full"
              :class="stretch_page && 'flex min-h-0 flex-1 flex-col'"
            >
              <slot :displayed_page="displayed_page"></slot>
            </div>
          </transition>
        </div>
      </div>
    </div>
  </app-window>
</template>
