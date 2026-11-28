import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SummaryCategory } from '@/views/study-session/session-summary/aggregate'

export type SessionPageName = 'settings' | 'studying' | 'payout' | 'stats' | 'summary-category'

export type SessionToolbarVariant =
  | 'rating'
  | 'edit'
  | 'settings-reset'
  | 'summary-edit'
  | 'bulk'
  | 'category-close'
  | 'summary-close'

type SessionPageSources = {
  state: Ref<string>
  active_page: Ref<'settings' | null>
  summary_stage: Ref<'payout' | 'stats'>
  summary_category: Ref<SummaryCategory | null>
  is_cover: Ref<boolean>
  sessionDecks: Ref<{ title?: string | null }[]>
}

type SessionToolbarSources = {
  current_page: Ref<SessionPageName>
  summary_editing_card: Ref<unknown>
  is_selecting: Ref<boolean>
  editing: Ref<boolean>
}

function holdWhile<T>(hidden: Ref<boolean>, derive: () => T) {
  return computed<T>((held) => (hidden.value && held !== undefined ? held : derive()))
}

function resolveToolbarVariant(
  page: SessionPageName,
  editing_card: unknown,
  is_bulk: boolean,
  editing: boolean
): SessionToolbarVariant {
  if (page === 'settings') return 'settings-reset'
  if (page === 'summary-category' && editing_card) return 'summary-edit'
  if (page === 'summary-category') return is_bulk ? 'bulk' : 'category-close'
  if (page === 'stats') return 'summary-close'

  return editing ? 'edit' : 'rating'
}

function resolveNavMode(
  page: SessionPageName,
  phase: 'studying' | 'summary',
  is_cover: boolean
): 'close' | 'stop' | 'back' {
  if (['settings', 'stats', 'summary-category'].includes(page)) return 'back'
  if (phase === 'summary' || is_cover) return 'close'

  return 'stop'
}

function resolveTitle(
  t: ReturnType<typeof useI18n>['t'],
  active_page: 'settings' | null,
  summary_category: SummaryCategory | null,
  decks: { title?: string | null }[]
): string {
  if (active_page === 'settings') return t('study-session.settings.title')
  if (summary_category) return t(`session-summary.category.${summary_category}-title`)

  return decks.length === 1 ? (decks[0]?.title ?? '') : t('study-session.multiple-decks-title')
}

export function useSessionPage({
  state,
  active_page,
  summary_stage,
  summary_category,
  is_cover,
  sessionDecks
}: SessionPageSources) {
  const { t } = useI18n()

  const phase = computed<'studying' | 'summary'>(() =>
    state.value === 'summary' ? 'summary' : 'studying'
  )

  const current_page = computed<SessionPageName>(() => {
    if (active_page.value === 'settings') return 'settings'
    if (phase.value === 'studying') return 'studying'
    if (summary_category.value) return 'summary-category'

    return summary_stage.value
  })

  const chrome_hidden = computed(() => current_page.value === 'payout')

  const header_page = holdWhile(chrome_hidden, () => current_page.value)

  const nav_mode = holdWhile(chrome_hidden, () =>
    resolveNavMode(current_page.value, phase.value, is_cover.value)
  )

  const title = holdWhile(chrome_hidden, () =>
    resolveTitle(t, active_page.value, summary_category.value, sessionDecks.value)
  )

  return { phase, current_page, header_page, nav_mode, title, chrome_hidden }
}

export function useSessionToolbar({
  current_page,
  summary_editing_card,
  is_selecting,
  editing
}: SessionToolbarSources) {
  const show_summary_select_button = computed(
    () => current_page.value === 'summary-category' && !summary_editing_card.value
  )
  const show_summary_bulk_bar = computed(
    () => current_page.value === 'summary-category' && is_selecting.value
  )

  const toolbar_variant = computed<SessionToolbarVariant>((held) =>
    current_page.value === 'payout'
      ? (held ?? 'rating')
      : resolveToolbarVariant(
          current_page.value,
          summary_editing_card.value,
          show_summary_bulk_bar.value,
          editing.value
        )
  )

  return { show_summary_select_button, toolbar_variant }
}
