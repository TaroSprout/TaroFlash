import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SessionPosition } from '../machine/session-position'
import { screenOf, type SessionScreen } from '../machine/session-screen'
import type { SessionMove } from '../session-screen-move'

function moveOf(screen: ComputedRef<SessionScreen>) {
  const first: SessionMove = { from: null, to: screen.value }

  return computed<SessionMove>((prev = first) => {
    const to = screen.value

    if (prev.to.name === to.name) return { from: prev.from, to }

    return { from: prev.to, to }
  })
}

export function useSessionChrome(
  position: Ref<SessionPosition>,
  came_from: Ref<SessionPosition | null>
) {
  const { t } = useI18n()

  const screen = computed(() => screenOf(position.value))

  const move = computed<SessionMove>(() => {
    const from = came_from.value ? screenOf(came_from.value) : null

    return { from, to: screen.value }
  })

  const chrome_move = moveOf(screen)

  const title = computed(() => {
    const key = screen.value.title_key

    return key ? t(key) : ''
  })

  return { screen, move, chrome_move, title }
}
