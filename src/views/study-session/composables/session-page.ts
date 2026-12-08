import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  categoryModeOf,
  navModeFor,
  openCategoryOf,
  pageFor,
  toolbarVariantFor,
  type SessionPageName,
  type SessionToolbarVariant
} from '../session-chrome'
import type { SessionPosition } from '../session-position'

function holdWhile<T>(hidden: Ref<boolean>, derive: () => T) {
  return computed<T>((held) => (hidden.value && held !== undefined ? held : derive()))
}

function resolveTitle(
  t: ReturnType<typeof useI18n>['t'],
  page: SessionPageName,
  position: SessionPosition,
  decks: readonly { title?: string | null }[]
): string {
  const category = openCategoryOf(position)

  if (page === 'round') return t('study-session.round.title')
  if (page === 'hand') return t('study-session.hand.title')
  if (page === 'settings') return t('study-session.settings.title')
  if (category) return t(`session-summary.category.${category}-title`)

  return decks.length === 1 ? (decks[0]?.title ?? '') : t('study-session.multiple-decks-title')
}

export function useSessionChrome(
  position: Ref<SessionPosition>,
  sessionDecks: Ref<readonly { title?: string | null }[]>
) {
  const { t } = useI18n()

  const current_page = computed<SessionPageName>(() => pageFor(position.value))

  const chrome_hidden = computed(() => current_page.value === 'payout')

  const header_page = holdWhile(chrome_hidden, () => current_page.value)

  const nav_mode = holdWhile(chrome_hidden, () => navModeFor(position.value))

  const title = holdWhile(chrome_hidden, () =>
    resolveTitle(t, current_page.value, position.value, sessionDecks.value)
  )

  const show_summary_select_button = computed(() => {
    const mode = categoryModeOf(position.value)

    return mode !== null && mode !== 'editing'
  })

  const toolbar_variant = computed<SessionToolbarVariant>((held) =>
    current_page.value === 'payout' ? (held ?? 'rating') : toolbarVariantFor(position.value)
  )

  return {
    current_page,
    header_page,
    nav_mode,
    title,
    chrome_hidden,
    toolbar_variant,
    show_summary_select_button
  }
}
