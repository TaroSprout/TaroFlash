import type { Component } from 'vue'
import type { CardSize } from '../components/card-size'
import type { Box } from '../overlap'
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

export type Axis = 'x' | 'y'

export type RowPosition = Readonly<Record<Axis, number>>

export type Row = {
  x: Track
  y?: { track: Track; span: number }
  isLocked?: (axis: Axis, down: number) => boolean
  lookAt: (stop: number, at: RowPosition) => Pose
  reachAt: (stop: number, at: RowPosition) => readonly Box[]
}

export type Ride = { row: Row; stop: number }

type SharedParts = {
  id: string
  component: Component
  props?: Record<string, unknown>
  is_floating?: boolean
  onTap?: () => void
  onSwipe?: (direction: SwipeDirection) => void
  onAim?: () => void
}

export type RestingObject = SharedParts & {
  placement: Placement
  journey?: Journey
  drag?: Drag
  spread_card?: CardSize
  ride?: undefined
  depth?: undefined
}

export type RidingObject = SharedParts & {
  ride: Ride
  depth: number
  placement?: undefined
  journey?: undefined
  drag?: undefined
  spread_card?: undefined
}

export type StageObject = RestingObject | RidingObject

export type Arrangement = readonly StageObject[]

export function backToFront(arrangement: Arrangement): StageObject[] {
  return [...arrangement].sort((a, b) => depthOf(a) - depthOf(b))
}

export function objectWith(arrangement: Arrangement, id: string): StageObject | undefined {
  return arrangement.find((object) => object.id === id)
}

function depthOf(object: StageObject): number {
  return object.ride ? object.depth : object.placement.depth
}
