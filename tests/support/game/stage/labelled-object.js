import { vi } from 'vite-plus/test'
import { h } from 'vue'

export const HOME = { x: 100, y: 200, tilt: 10, scale: 0.5 }
export const AWAY = { x: 300, y: 400, tilt: 0, scale: 1 }

export const Label = {
  props: ['name'],
  render() {
    return h('span', this.name)
  }
}

export function objectAt(id, placement, actions) {
  return {
    id,
    component: Label,
    props: { name: id },
    placement: { ...HOME, depth: 0, ...placement },
    ...actions
  }
}

export function actions() {
  return { onTap: vi.fn(), onSwipe: vi.fn() }
}

export function from(pose, dx, dy) {
  return { ...pose, x: pose.x + dx, y: pose.y + dy }
}
