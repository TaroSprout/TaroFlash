import type { gsap } from 'gsap'
import type { SelectedStop } from './selected-stop'
import type { TrackPosition } from './track-position'

export type Scrolling = { notch: 'steps' | 'pulls'; holds_still_ms: number }

export type Landing = { stop: number; settle: () => gsap.core.Tween | null }

export type Gripped = { position: TrackPosition; selection: SelectedStop; onMove: () => void }

export type GripMoves = {
  grab: () => Landing | null
  pullTo: (raw: number) => Landing | null
  letGo: () => Landing
  settleOn: (stop: number) => Landing
}

export type Grip = { lag: number; scrolling: Scrolling; take: (gripped: Gripped) => GripMoves }
