import { computed, ref, watch, type Ref } from 'vue'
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

  const header_page = computed<SessionPageName>((held) =>
    chrome_hidden.value && held ? held : current_page.value
  )

  const nav_mode = computed<'close' | 'stop' | 'back'>((held) => {
    if (chrome_hidden.value && held) return held
    if (['settings', 'stats', 'summary-category'].includes(current_page.value)) return 'back'
    if (phase.value === 'summary' || is_cover.value) return 'close'

    return 'stop'
  })

  const title = computed<string>((held) => {
    if (chrome_hidden.value && held !== undefined) return held
    if (active_page.value === 'settings') return t('study-session.settings.title')
    if (summary_category.value) {
      return t(`session-summary.category.${summary_category.value}-title`)
    }

    return sessionDecks.value.length === 1
      ? (sessionDecks.value[0]?.title ?? '')
      : t('study-session.multiple-decks-title')
  })

  return { phase, current_page, header_page, nav_mode, title, chrome_hidden }
}

export function useSessionToolbar({
  current_page,
  summary_editing_card,
  is_selecting,
  editing
}: SessionToolbarSources) {
  const last_toolbar_variant = ref<SessionToolbarVariant>('rating')

  const show_summary_select_button = computed(
    () => current_page.value === 'summary-category' && !summary_editing_card.value
  )
  const show_summary_bulk_bar = computed(
    () => current_page.value === 'summary-category' && is_selecting.value
  )

  const toolbar_variant = computed<SessionToolbarVariant>(() => {
    if (current_page.value === 'settings') return 'settings-reset'

    if (current_page.value === 'summary-category' && summary_editing_card.value) {
      return 'summary-edit'
    }

    if (current_page.value === 'summary-category') {
      return show_summary_bulk_bar.value ? 'bulk' : 'category-close'
    }

    if (current_page.value === 'stats') return 'summary-close'
    if (current_page.value === 'payout') return last_toolbar_variant.value

    return editing.value ? 'edit' : 'rating'
  })

  watch(toolbar_variant, (variant) => {
    last_toolbar_variant.value = variant
  })

  return { show_summary_select_button, toolbar_variant }
}
