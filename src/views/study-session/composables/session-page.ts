import { computed, type ComputedRef, type Ref } from 'vue'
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
import { screenOf, type SessionScreen } from '../session-screen'
import type { SessionMove } from '../session-screen-move'
import { isStage } from '../study-stage'

function holdWhile<T>(hidden: Ref<boolean>, derive: () => T) {
  return computed<T>((held) => (hidden.value && held !== undefined ? held : derive()))
}

function moveOf(screen: ComputedRef<SessionScreen>) {
  return computed<SessionMove>((prev) => {
    const to = screen.value

    if (prev === undefined) return { from: null, to }
    if (prev.to.name === to.name) return { from: prev.from, to }

    return { from: prev.to, to }
  })
}

function resolveTitle(
  t: ReturnType<typeof useI18n>['t'],
  page: SessionPageName,
  position: SessionPosition
): string {
  const category = openCategoryOf(position)

  if (page === 'round' || isStage(position, 'resuming')) return t('study-session.round.title')
  if (page === 'hand') return t('study-session.hand.title')
  if (page === 'stats') return t('session-summary.stats-title')
  if (category) return t(`session-summary.category.${category}-title`)

  return ''
}

export function useSessionChrome(position: Ref<SessionPosition>) {
  const { t } = useI18n()

  const screen = computed(() => screenOf(position.value))

  const move = moveOf(screen)

  const chrome_screen = computed<SessionScreen>((held) =>
    screen.value.chrome === 'hidden' && held !== undefined ? held : screen.value
  )

  const chrome_move = moveOf(chrome_screen)

  const current_page = computed<SessionPageName>(() => pageFor(position.value))

  const chrome_hidden = computed(() => current_page.value === 'payout')

  const header_page = holdWhile(chrome_hidden, () => current_page.value)

  const nav_mode = holdWhile(chrome_hidden, () => navModeFor(position.value))

  const title = holdWhile(chrome_hidden, () => resolveTitle(t, current_page.value, position.value))

  const show_summary_select_button = computed(() => {
    const mode = categoryModeOf(position.value)

    return mode !== null && mode !== 'editing'
  })

  const toolbar_variant = computed<SessionToolbarVariant>((held) =>
    current_page.value === 'payout' ? (held ?? 'none') : toolbarVariantFor(position.value)
  )

  return {
    screen,
    move,
    chrome_screen,
    chrome_move,
    current_page,
    header_page,
    nav_mode,
    title,
    chrome_hidden,
    toolbar_variant,
    show_summary_select_button
  }
}
