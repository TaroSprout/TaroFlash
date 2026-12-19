import type { Component } from 'vue'
import type { Padding, Placement, VirtualElement } from '@floating-ui/vue'
import type { SfxRole } from '@/sfx/roles'

export type LayerWeight = 'modal' | 'light' | 'passive'

export type StackWeight = Exclude<LayerWeight, 'passive'>

export type SpacingPoint = `${number}` | `${number}x${number}`

export type Anchor = HTMLElement | DOMRect | VirtualElement

export type AnchoredPlacement = {
  anchor: () => Anchor | undefined
  side?: Placement | (() => Placement)
  gap?: number
  padding?: Padding
  fallback_placements?: Placement[]
  flip_cross_axis?: boolean
  match_reference_width?: boolean
  fit_viewport?: boolean
}

export type DockedSide = 'left' | 'above' | 'over'

export type DockedPlacement = {
  kind: 'docked'
  anchor: () => HTMLElement | undefined
  side: () => DockedSide | undefined
}

export type BasePlacement = 'center' | AnchoredPlacement | DockedPlacement

export type SheetPlacement = {
  base: BasePlacement
  sheet_below: SpacingPoint
  full_bleed?: boolean
}

export type PlacementOption = BasePlacement | SheetPlacement

export type ResolvedPlacement = 'center' | 'anchored' | 'docked' | 'sheet'

export type CloseReason = 'outside' | 'esc' | 'close' | 'displaced' | 'scroll'

export type LayerVeto = (reason: CloseReason) => boolean | Promise<boolean>

export type LayerMotion = {
  enter: (el: Element, done: () => void) => void
  leave: (el: Element, done: () => void) => void
}

export type LayerOptions = {
  weight?: LayerWeight
  placement?: PlacementOption
  closes_on?: CloseReason[]
  opener?: () => HTMLElement | undefined
  passes_through?: (target: Element) => boolean
  veto?: LayerVeto
  open_sfx?: SfxRole
  close_sfx?: SfxRole
}

export type LayerMount = {
  component: Component
  props: Readonly<Record<string, unknown>>
  settle: (outcome: unknown) => void
}

export type Layer = {
  id: string
  seq: number
  weight: StackWeight
  placement: PlacementOption
  host?: string
  opener?: () => HTMLElement | undefined
  surface?: HTMLElement
  closes_on: ReadonlySet<CloseReason>
  passes_through?: (target: Element) => boolean
  veto?: LayerVeto
  mount?: LayerMount
  entered: Promise<void>
  markEntered: () => void
  requestClose: (reason: CloseReason) => void
  onClose?: (reason: CloseReason) => void
}

export type LayerInit = Omit<
  Layer,
  'seq' | 'host' | 'surface' | 'requestClose' | 'entered' | 'markEntered'
>

export const DEFAULT_CLOSES_ON: readonly CloseReason[] = Object.freeze(['outside', 'esc', 'close'])
