import type { OverlayPresentation } from '@/stores/overlay-stack'

export type DialogPoint = 'dialog-sm' | 'dialog-md' | 'dialog-lg'

export type WindowPoint =
  | 'collection-create'
  | 'collection-edit'
  | 'lesson-upload'
  | 'signup'
  | 'feedback-board'
  | 'login'
  | 'deck-settings'
  | 'member-settings'

export type SurfacePoint = DialogPoint | WindowPoint

export type OverlaySurfaceProps = {
  mode?: OverlayPresentation
  sheet_at?: SurfacePoint
  full_bleed?: boolean
}
