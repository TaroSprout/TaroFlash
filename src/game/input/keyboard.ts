import { onBeforeUnmount, onMounted } from 'vue'
import { hasEditableFocus } from '@/platform/keyboard'
import type { ActionSet, StudyAction } from './action-set'

type Bindings = Record<ActionSet['kind'], Partial<Record<string, StudyAction>>>

const PRESS_BUTTON_KEY = ' '

const BINDINGS: Bindings = {
  studying: { ' ': 'flip', ArrowRight: 'pass', ArrowLeft: 'fail' }
}

export function useKeyboard(offered: () => ActionSet | null) {
  onMounted(() => document.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

  function onKeydown(event: KeyboardEvent) {
    if (belongsToBrowser(event)) return

    const action_set = offered()
    const run = boundAction(event.key, action_set)

    if (!run) return

    event.preventDefault()

    if (!event.repeat) run()
  }
}

function belongsToBrowser(event: KeyboardEvent): boolean {
  return hasModifier(event) || hasEditableFocus() || pressesButton(event)
}

function hasModifier({ ctrlKey, altKey, metaKey, shiftKey }: KeyboardEvent): boolean {
  return ctrlKey || altKey || metaKey || shiftKey
}

function pressesButton({ key }: KeyboardEvent): boolean {
  return key === PRESS_BUTTON_KEY && document.activeElement instanceof HTMLButtonElement
}

function boundAction(key: string, action_set: ActionSet | null) {
  if (!action_set) return null

  const action = BINDINGS[action_set.kind][key]

  return action ? action_set.run[action] : null
}
