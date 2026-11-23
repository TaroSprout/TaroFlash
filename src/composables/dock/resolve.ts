import type { PALETTES, SEMANTIC_ALIASES } from '@/utils/palette/registry'

export type DockPalette = keyof typeof PALETTES | keyof typeof SEMANTIC_ALIASES

export type DockKey = {
  id?: string
  icon: string
  label: string
  aria_label?: string
  icon_only?: boolean
  badge?: number
  palette?: DockPalette
  disabled?: boolean
  loading?: boolean
} & ({ onPress: (anchor: HTMLElement | null) => void } | { popover: string })

export type DockMenuItem = Pick<DockKey, 'icon' | 'label' | 'disabled'> &
  ({ onPick: (anchor: HTMLElement | null) => void } | { popover: string })

export type DockSlot =
  | { kind: 'taro-phone' }
  | { kind: 'more'; items: DockMenuItem[] }
  | { kind: 'key'; key: DockKey; main?: boolean }

export type DockDeclaration = {
  back_key?: boolean
  bottom_dock?: DockSlot[] | null
  side_dock?: { top?: DockSlot[]; foot?: DockSlot[]; phone?: boolean } | null
}

export type ResolvedDock = {
  back_key: boolean
  bottom_dock: DockSlot[] | null
  side_dock: { top: DockSlot[]; foot: DockSlot[]; phone: boolean } | null
}

type SideGroups = { top?: DockSlot[]; foot?: DockSlot[]; phone?: boolean }

function resolveBackKey(declarations: DockDeclaration[]): boolean {
  const winner = declarations.find((declaration) => declaration.back_key !== undefined)

  return winner?.back_key ?? false
}

function resolveBottomDock(declarations: DockDeclaration[]): DockSlot[] | null {
  const winner = declarations.find((declaration) => declaration.bottom_dock !== undefined)

  if (!winner) return []

  return winner.bottom_dock ?? null
}

function resolveSideDock(declarations: DockDeclaration[]): ResolvedDock['side_dock'] {
  const groups: SideGroups = {}

  for (const { side_dock } of declarations) {
    if (side_dock === undefined) continue

    if (side_dock === null) return hasAnyGroup(groups) ? fillGroups(groups) : null

    groups.top ??= side_dock.top
    groups.foot ??= side_dock.foot
    groups.phone ??= side_dock.phone
    if (groups.top && groups.foot && groups.phone !== undefined) break
  }

  return fillGroups(groups)
}

function hasAnyGroup({ top, foot, phone }: SideGroups): boolean {
  return !!top || !!foot || phone !== undefined
}

function fillGroups({ top, foot, phone }: SideGroups) {
  return { top: top ?? [], foot: foot ?? [], phone: phone ?? true }
}

export function dockSlotKey(slot: DockSlot): string {
  if (slot.kind !== 'key') return slot.kind

  const { key } = slot

  if ('popover' in key) return `key|popover:${key.popover}|${key.icon}`
  if (key.id) return `key|press:${key.id}`

  return `key|press:${key.label}|${key.icon}`
}

export function resolveDock(declarations: DockDeclaration[]): ResolvedDock {
  return {
    back_key: resolveBackKey(declarations),
    bottom_dock: resolveBottomDock(declarations),
    side_dock: resolveSideDock(declarations)
  }
}
