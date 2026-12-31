import type { Component } from 'vue'
import type { Pose } from './pose'
import type { SwipeDirection } from './swipe'
import type { Track } from './track'

export type Placement = {
  x: number
  y: number
  tilt: number
  scale: number
  depth: number
}

export type Move = {
  duration: number
  ease: gsap.TweenVars['ease']
  delay?: number
  onStart?: () => void
}

export type Journey = Move & { to: string }

export type Drag = { axis: 'x'; tilt: number; back: Move }

export type Ride = { track: Track; stop: number; lookAt: (at: number) => Pose }

export type StageObject = {
  id: string
  component: Component
  props?: Record<string, unknown>
  placement: Placement
  is_floating?: boolean
  journey?: Journey
  drag?: Drag
  ride?: Ride
  onTap?: () => void
  onSwipe?: (direction: SwipeDirection) => void
  onAim?: () => void
}

export type Arrangement = readonly StageObject[]

export function backToFront(arrangement: Arrangement): StageObject[] {
  return [...arrangement].sort((a, b) => a.placement.depth - b.placement.depth)
}
