<script setup lang="ts">
import { computed, provide, ref, shallowRef, toRef, useTemplateRef, watch } from 'vue'
import { useDockMode, type DockMode } from '@/composables/dock-mode'
import {
  deckBaseSfx,
  editMode,
  importMode,
  reorderMode,
  selectMode,
  type DeckMode
} from '@/views/deck/composables/deck-mode'
import { useI18n } from 'vue-i18n'
import { useNoticeStore } from '@/stores/notice-store'
import DeckHero from '@/views/deck/deck-hero/index.vue'
import DeckShell from './deck-shell.vue'
import DeckSkeleton from './skeleton.vue'
import ModeToolbar from './mode-toolbar/index.vue'
import ModeToolbarSkeleton from './mode-toolbar/skeleton.vue'
import ModeStack from './mode-stack.vue'
import CardGridSkeleton from './card-grid/skeleton.vue'
import CardGridEmpty from './card-grid/empty-state.vue'
import { PortaledPanel } from '@/components/dock'
import { openDockPopover } from '@/composables/dock'
import PageSettingsPanel from './mode-toolbar/page-settings-panel.vue'
import SourcePanel from './card-import/source-panel.vue'
import { useDeckQuery } from '@/api/decks'
import {
  cardEditorKey,
  cardImportKey,
  cardSearchKey,
  useCardImport,
  useCardListController,
  useCardEditMenu,
  useCardSearch,
  useEditorBreakpointSync,
  useEditorSurface
} from '@/views/deck/composables'
import { useDeckDock } from '@/views/deck/composables/deck-dock'
import { useLayoutContext } from '@/layout-context'
import { deckViewShellKey, useDeckViewShell } from '@/views/deck/composables/view-shell'
import { mobileCardEditorKey, useMobileCardEditor } from './mobile-editor/use-mobile-card-editor'

const { id: deck_id } = defineProps<{
  id: string
}>()

const { t } = useI18n()
const notice = useNoticeStore()
const id = toRef(() => Number(deck_id))

const image_url = ref<string | undefined>()
const toolbar = useTemplateRef<HTMLElement>('toolbar')

const deck_query = useDeckQuery(id)
const deck = deck_query.data

const deck_modes = shallowRef<Record<DeckMode, DockMode>>()
const modes = useDockMode<DeckMode>(() => deck_modes.value!, deckBaseSfx)

const deck_view = useTemplateRef<HTMLElement>('deck_view')
const shell = useDeckViewShell(modes, deck_view)
provide(deckViewShellKey, shell)

// query text is owned here so it can be fed into the list controller (for the
// RPC) and into useCardSearch (so the search bar can read/write it) without
// either composable depending on the other.
const search_query = ref<string>('')

const editor = useCardListController({ deck_id: id.value, shell, modes, search_query })
provide(cardEditorKey, editor)

const search = useCardSearch(search_query, editor.list.all_cards, editor.isLoading)
provide(cardSearchKey, search)

const card_import = useCardImport({ editor, modes })
provide(cardImportKey, card_import)

const { answer: layout_answer } = useLayoutContext()

const select_mode = selectMode(editor.selection, editor.actions)
const import_mode = importMode(card_import, openImportSources)
const edit_mode = editMode()
const reorder_mode = reorderMode()

deck_modes.value = {
  select: select_mode,
  import: import_mode,
  edit: { ...edit_mode, on_enter: resetSort },
  reorder: { ...reorder_mode, on_enter: resetSort }
}

const mobile_editor = useMobileCardEditor(editor)
provide(mobileCardEditorKey, mobile_editor)

useEditorBreakpointSync(modes, editor, mobile_editor)

const surface = useEditorSurface({ editor, shell, mobile_editor })
const menu = useCardEditMenu({ editor, shell, surface })

const dock_loading = toRef(() => !deck.value)
const dock_has_cards = toRef(() => (deck.value?.card_count ?? 0) > 0)

useDeckDock({
  loading: dock_loading,
  has_cards: dock_has_cards,
  modes,
  surface,
  menu
})

const view_state = computed<'loading' | 'empty' | 'ready'>(() => {
  if (editor.list.all_cards.value.length > 0) return 'ready'
  if (search.is_active.value) return 'ready'
  // Import mode outranks the empty state, so the incoming cards can preview.
  if (shell.mode.value === 'import') return 'ready'

  return editor.isLoading.value ? 'loading' : 'empty'
})

// Both empty states stand a full screen tall, so the column carries no bottom
// padding under them — added to the height it already has, it scrolls the page.
const fills_viewport = computed(
  () =>
    view_state.value === 'empty' || (shell.mode.value === 'import' && !card_import.has_cards.value)
)

const show_skeleton = computed(() => !deck.value)

function resetSort() {
  shell.setSortBy('default')
}

function openImportSources() {
  if (layout_answer.value?.layout_mode === 'desktop') return

  openDockPopover('import-sources', null)
}

watch(deck_query.error, (err) => {
  if (err) notice.error(t('deck-view.load-error'))
})
</script>

<template>
  <deck-skeleton v-if="show_skeleton" />

  <section
    v-else
    ref="deck_view"
    data-testid="deck-view"
    class="flex flex-col pt-(--page-pt) gap-3"
  >
    <deck-shell>
      <template #hero>
        <deck-hero
          class="relative z-30 desktop:sticky desktop:top-[calc(var(--header-height)+--spacing(6))]"
          :deck="deck!"
          :image-url="image_url"
          :hide-actions="view_state === 'empty'"
        />
      </template>

      <template #main>
        <div
          data-testid="deck-view__main"
          :data-mode="shell.mode.value"
          class="relative w-full side-dock:w-[calc(100%+var(--content-padding))] side-dock:mr-[calc(var(--content-padding)*-1)]"
          :class="
            fills_viewport
              ? 'desktop:flex desktop:flex-col desktop:h-[calc(100dvh-var(--header-height)-var(--spacing)*6)]'
              : 'pb-[1rem]'
          "
        >
          <div
            v-if="shell.mode.value !== 'import'"
            ref="toolbar"
            data-testid="deck-view__toolbar"
            class="sticky top-[calc(var(--header-height)+--spacing(6))] z-20 hidden desktop:block"
          >
            <div
              data-testid="deck-view__toolbar-backing"
              aria-hidden="true"
              class="absolute inset-x-0 bottom-0 top-[calc((var(--header-height)+--spacing(6))*-1)] -z-10 bg-surface"
            ></div>
            <mode-toolbar-skeleton v-if="view_state === 'empty'" />
            <mode-toolbar v-else />
          </div>

          <card-grid-empty
            v-if="view_state === 'empty'"
            data-testid="deck-view__empty"
            class="desktop:mt-6"
          />
          <card-grid-skeleton v-else-if="view_state === 'loading'" class="desktop:mt-6" />
          <mode-stack v-else class="desktop:mt-6" :sticky_header="toolbar" />
        </div>
      </template>
    </deck-shell>

    <portaled-panel name="page-settings">
      <page-settings-panel />
    </portaled-panel>

    <portaled-panel name="import-sources">
      <source-panel class="w-70 max-w-full" />
    </portaled-panel>
  </section>
</template>
