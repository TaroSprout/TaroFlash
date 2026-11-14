import { onScopeDispose, readonly, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { useDockDeclaration } from '@/components/dock/declarations'
import type { DockDeclaration } from '@/components/dock/resolve'
import { useShortcuts } from '@/composables/shortcuts'
import { emitSfx } from '@/sfx/bus'
import type { SfxRole } from '@/sfx/roles'

export type DockMode = {
  keys: (mode: { leave: () => void }) => DockDeclaration
  on_enter?: () => void
  on_leave?: () => void
  sfx: SfxRole
  esc_leaves: boolean
}

let next_scope = 0

const modes_on = ref(0)

export function isDockModeOn(): boolean {
  return modes_on.value > 0
}

export function useDockMode<M extends string>(
  modes: MaybeRefOrGetter<Record<M, DockMode>>,
  base_sfx: (from: M) => SfxRole
) {
  const mode = ref<M>()
  const shortcuts = useShortcuts(`dock-mode-${next_scope++}`, { priority: 'low' })

  function definition(target: M): DockMode {
    return toValue(modes)[target]
  }

  function enter(next: M, sfx?: SfxRole) {
    const previous = mode.value

    if (previous === next) return

    if (previous) definition(previous).on_leave?.()
    else modes_on.value++

    mode.value = next
    definition(next).on_enter?.()

    const role = sfx ?? definition(next).sfx

    emitSfx(role)
  }

  function exit(): M | undefined {
    const from = mode.value

    if (!from) return

    mode.value = undefined
    modes_on.value--
    definition(from).on_leave?.()

    return from
  }

  function leave(sfx?: SfxRole) {
    const from = exit()

    if (!from) return

    const role = sfx ?? base_sfx(from)
    emitSfx(role)
  }

  function leaveSilently() {
    exit()
  }

  function onEsc() {
    const current = mode.value

    if (current && definition(current).esc_leaves) leave()

    return true
  }

  shortcuts.register({ combo: 'esc', when: () => !!mode.value, handler: onEsc })

  useDockDeclaration(() => {
    const current = mode.value

    if (!current) return undefined

    return definition(current).keys({ leave: () => leave() })
  })

  onScopeDispose(leaveSilently)

  return { mode: readonly(mode), enter, leave, leaveSilently }
}
