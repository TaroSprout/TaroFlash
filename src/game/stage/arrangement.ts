import type { Component } from 'vue'
import type { SwipeDirection } from './swipe'

export type Placement = {
  x: number
  y: number
  tilt: number
  scale: number
  depth: number
}

export type StageObject = {
  id: string
  component: Component
  props?: Record<string, unknown>
  placement: Placement
  onTap?: () => void
  onSwipe?: (direction: SwipeDirection) => void
}

export type Arrangement = readonly StageObject[]

export function backToFront(arrangement: Arrangement): StageObject[] {
  return [...arrangement].sort((a, b) => a.placement.depth - b.placement.depth)
}
