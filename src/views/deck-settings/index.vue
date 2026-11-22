<script setup lang="ts">
import {
  computed,
  onMounted,
  provide,
  ref,
  useTemplateRef,
  watch,
  type ComponentPublicInstance
} from 'vue'
import { useI18n } from 'vue-i18n'
import DeckAside from './deck-aside.vue'
import DeckSaveButton from './deck-save-button.vue'
import { deckSettingsCloseKey } from './layout'
import { useWindowChrome } from './window-chrome'
import { emitSfx } from '@/sfx/bus'
import {
  useDeckEditor,
  deckEditorKey,
  useDeckDangerActions,
  deckDangerActionsKey
} from '@/composables/deck'
import type { WindowLayout } from '@/components/layout-kit/paged-window'
import { useAlert } from '@/composables/alert'
import { useLayerContext } from '@/overlay'
import { PinnedPreview as DeckPinnedPreview } from '@/components/deck'
import PagedWindow, {
  type PagedWindowGroup,
  type Page
} from '@/components/layout-kit/paged-window/index.vue'
import TabDetails from './tab-details/index.vue'
import TabDesign from './tab-design/index.vue'
import TabReviewPacing from './tab-review-pacing/index.vue'
import TabReviewHistory from './tab-review-history/index.vue'
import TabDangerZone from './tab-danger-zone/index.vue'
import { PAGE_META, type PageValue } from './pages'

export type DeckSettingsResponse = boolean
export type ActivePage = PageValue

const { deck, initial_page, initial_side } = defineProps<{
  deck: Deck
  initial_page?: ActivePage
  initial_side?: CardSide
}>()

const PAGE_COMPONENTS = {
  details: TabDetails,
  design: TabDesign,
  'review-pacing': TabReviewPacing,
  'review-history': TabReviewHistory,
  'danger-zone': TabDangerZone
}

const { t } = useI18n()

const { close, onCloseRequest, entered: after_enter } = useLayerContext()

const editor = useDeckEditor(deck)
provide(deckEditorKey, editor)

const danger = useDeckDangerActions(editor, deck, close)
provide(deckDangerActionsKey, danger)

const alert = useAlert()

onCloseRequest(async () => {
  if (!editor.is_dirty.value) return true

  const { response } = alert.warn({
    title: 'deck.settings-modal.unsaved-alert.title',
    message: 'deck.settings-modal.unsaved-alert.message',
    confirmLabel: 'deck.settings-modal.unsaved-alert.confirm',
    cancelLabel: 'deck.settings-modal.unsaved-alert.cancel'
  })
  return await response
})

const active_page = ref<ActivePage | null>(initial_page ?? null)

const pager = useTemplateRef<{ layout_mode: WindowLayout; displayed_page: string }>('pager')
const active_page_ref = useTemplateRef<{ onChromeBack?: () => boolean }>('active_page_ref')

const preview_el = useTemplateRef<HTMLElement>('preview_el')
const aside_instance = useTemplateRef<ComponentPublicInstance>('aside_instance')
const aside_el = computed(() => aside_instance.value?.$el as HTMLElement | undefined)

const chrome = useWindowChrome(preview_el, aside_el)

const layout_mode = computed<WindowLayout>(() => pager.value?.layout_mode ?? 'phone')
const displayed_page = computed(() => pager.value?.displayed_page ?? 'directory')
provide(deckSettingsCloseKey, close)

const pages = computed<Page[]>(() =>
  (Object.keys(PAGE_META) as PageValue[]).map((value) => ({
    value,
    icon: PAGE_META[value].icon,
    label: t(PAGE_META[value].labelKey),
    danger: value === 'danger-zone',
    sidebar: value !== 'details'
  }))
)

const groups = computed<PagedWindowGroup[]>(() => [
  {
    key: 'appearance',
    heading: t('deck.settings-modal.index.general-heading'),
    entries:
      layout_mode.value === 'phone'
        ? ['details', 'design', 'danger-zone']
        : ['design', 'danger-zone']
  },
  {
    key: 'review-pacing',
    heading: t('deck.settings-modal.index.review-pacing-heading'),
    entries: ['review-pacing', 'review-history']
  }
])

const header_title = computed(() => deck.title || t('deck.settings-modal.title'))

const visible_side = computed(() =>
  displayed_page.value === 'design' ? editor.active_side.value : 'cover'
)

// Phone mode has no pinned preview or aside to clear away, so full-bleed is a
// desktop/tablet-only concern.
const is_full_bleed = computed(
  () =>
    layout_mode.value !== 'phone' &&
    Boolean(PAGE_META[displayed_page.value as PageValue]?.full_bleed)
)

onMounted(async () => {
  if (initial_side) {
    await after_enter
    editor.setActiveSide(initial_side)
  }
})

function runChromeSync() {
  return is_full_bleed.value ? chrome.tuck() : chrome.restore()
}

function onPreviewSide(side: CardSide) {
  if (displayed_page.value !== 'design') return

  editor.setActiveSide(side)
}

function onBack() {
  emitSfx('ui.press')
  active_page.value = null
}

function onChromeBack() {
  if (active_page_ref.value?.onChromeBack?.()) {
    emitSfx('ui.press')
    return
  }

  onBack()
}

// Leaving a page (back to the index) resets the designer side to cover — assign
// directly rather than via setActiveSide so it doesn't fire the slide sfx.
watch(active_page, (page) => {
  if (page === null) editor.active_side.value = 'cover'
})

// The preview and aside remount in their untucked pose past the phone
// boundary, dropping the imperative tuck styling — snap it back on (re)appear.
watch([preview_el, aside_el], ([preview]) => {
  if (preview) chrome.snap(is_full_bleed.value)
})
</script>

<template>
  <paged-window
    ref="pager"
    data-testid="deck-settings-container"
    data-palette="green"
    :data-layout="layout_mode"
    :class="[
      layout_mode === 'desktop' ? 'w-238!' : 'w-full! max-w-205.5', // desktop : not desktop
      layout_mode !== 'phone' && 'h-181.5', // table & desktop
      layout_mode === 'phone' // phone : not phone
        ? '[--deck-settings-padding:var(--window-px)]'
        : '[--deck-settings-padding:0px]',
      chrome.is_tucked.value && '[--window-rail-z:15]'
    ]"
    :pages="pages"
    :groups="groups"
    phone_below="208"
    sidebar_above="240"
    :stretch_page="is_full_bleed"
    :span_rail="chrome.is_retracted.value"
    :pattern_config="{ pattern: 'endless-clouds' }"
    :between="runChromeSync"
    v-model:active="active_page"
    @back="onChromeBack"
  >
    <template #header-content>
      <div
        data-testid="deck-settings__header"
        class="w-full flex flex-col overlay-downgrade-flush:items-center overlay-downgrade-flush:text-center"
        :class="layout_mode === 'tablet' && 'pt-4'"
      >
        <h1 data-testid="deck-settings__header-title" class="flex items-center gap-3 text-5xl">
          {{ header_title }}
        </h1>
      </div>
    </template>

    <template #default="{ displayed_page: page }">
      <component :is="PAGE_COMPONENTS[page as PageValue]" ref="active_page_ref" />
    </template>

    <template #directory-footer>
      <deck-save-button v-if="layout_mode === 'phone'" />
    </template>

    <template v-if="layout_mode !== 'phone'" #rail>
      <div data-testid="deck-settings__rail" class="flex flex-1 flex-col items-end gap-8 pb-8">
        <div class="pt-6 pr-(--window-px)">
          <div
            ref="preview_el"
            data-testid="deck-settings__pinned-preview"
            :data-tucked="chrome.is_tucked.value"
            :class="chrome.is_tucked.value && 'pointer-events-none'"
          >
            <deck-pinned-preview
              :cover="editor.draft.cover_config"
              :card_attributes="editor.draft.card_attributes"
              :side="visible_side"
              :tucked="chrome.is_tucked.value"
              :front_text="editor.preview_front_text.value"
              :back_text="editor.preview_back_text.value"
              :cover_editing="displayed_page === 'design'"
              :cover_image="editor.cover_image"
              hover_lift
              @update:side="onPreviewSide"
            />
          </div>
        </div>

        <div
          data-testid="deck-settings__aside-track"
          class="flex w-92 flex-1 flex-col overflow-x-clip"
        >
          <deck-aside
            ref="aside_instance"
            data-testid="deck-settings__aside"
            class="flex-1"
            :class="layout_mode === 'tablet' ? 'pr-22' : 'px-8'"
          />
        </div>
      </div>
    </template>
  </paged-window>
</template>
