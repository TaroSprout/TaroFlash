import { onBeforeUnmount, onMounted, ref, type Ref, type ShallowRef } from 'vue'
import { emitSfx } from '@/sfx/bus'
import { tap as hapticTap } from '@/platform/haptics'
import { orderedRange, wordIndexAt, type WordRange } from './word-geometry'

const TAP_SLOP = 10

const LONG_PRESS_MS = 400

export type WordGestureOptions = {
  content: Readonly<ShallowRef<HTMLElement | null>>
  matchRangeAt: (index: number) => WordRange | null
  commitRange: (range: WordRange) => void
  onDismiss: () => void
  onManualScroll?: () => void
}

type Gesture = WordGestureOptions & {
  focus_index: Ref<number | null>
  anchor_index: Ref<number | null>
  committed: Ref<WordRange | null>
  touch_point: Ref<{ x: number; y: number } | null>
  press_on_committed: boolean
  tap: { x: number; y: number; index: number | null } | null
  touch_selecting: boolean
  long_press_timer: ReturnType<typeof setTimeout> | null
  suppress_gesture_click: boolean
}

function blockScrollWhileSelecting(g: Gesture, event: TouchEvent) {
  if (g.touch_selecting) event.preventDefault()
}

function swallowGestureClick(g: Gesture, event: MouseEvent) {
  if (g.suppress_gesture_click) {
    g.suppress_gesture_click = false
    event.stopPropagation()
    return
  }

  if (g.content.value?.contains(event.target as Node)) event.stopPropagation()
}

function disarmGestureClick(g: Gesture) {
  g.suppress_gesture_click = false
}

function committedContains(g: Gesture, index: number): boolean {
  const range = g.committed.value
  return range !== null && index >= range.lo && index <= range.hi
}

function cancelLongPress(g: Gesture) {
  if (g.long_press_timer === null) return

  clearTimeout(g.long_press_timer)
  g.long_press_timer = null
}

function armTouchSelection(g: Gesture) {
  g.long_press_timer = null

  if (!g.tap || g.tap.index === null) return

  g.touch_selecting = true
  g.anchor_index.value = g.tap.index
  g.focus_index.value = g.tap.index
  g.touch_point.value = { x: g.tap.x, y: g.tap.y }
  hapticTap()
  emitSfx('gesture.tick')
}

function beginTap(g: Gesture, event: PointerEvent) {
  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)
  g.tap = { x: event.clientX, y: event.clientY, index }
  if (index !== null) g.long_press_timer = setTimeout(() => armTouchSelection(g), LONG_PRESS_MS)
}

function beginDrag(g: Gesture, event: PointerEvent) {
  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)

  if (index === null) {
    if (g.committed.value) {
      g.committed.value = null
      g.onDismiss()
    }
    return
  }

  g.press_on_committed = committedContains(g, index)
  g.committed.value = null

  event.preventDefault()
  try {
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  } catch {}

  g.anchor_index.value = index
  g.focus_index.value = index
}

function pointerDown(g: Gesture, event: PointerEvent) {
  const begin = event.pointerType === 'touch' ? beginTap : beginDrag
  begin(g, event)
}

function extendTouchSelection(g: Gesture, event: PointerEvent) {
  g.touch_point.value = { x: event.clientX, y: event.clientY }

  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)

  if (index === null || index === g.focus_index.value) return

  g.focus_index.value = index
  emitSfx('gesture.tick')
}

function trackTap(g: Gesture, event: PointerEvent) {
  if (g.touch_selecting) {
    extendTouchSelection(g, event)
    return
  }
  if (!g.tap) return

  if (Math.hypot(event.clientX - g.tap.x, event.clientY - g.tap.y) > TAP_SLOP) {
    cancelLongPress(g)
    g.tap = null
    g.onManualScroll?.()
  }
}

function pointerMove(g: Gesture, event: PointerEvent) {
  if (event.pointerType === 'touch') {
    trackTap(g, event)
    return
  }

  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)

  if (g.anchor_index.value !== null) {
    if (index !== null && index !== g.focus_index.value) {
      g.focus_index.value = index
      emitSfx('gesture.tick')
    }
    return
  }

  if (g.committed.value) return

  if (index !== g.focus_index.value) g.focus_index.value = index
}

function commitDrag(g: Gesture) {
  if (g.anchor_index.value === null || g.focus_index.value === null) return

  const toggled_off = g.press_on_committed && g.anchor_index.value === g.focus_index.value
  g.press_on_committed = false

  if (toggled_off) {
    g.onDismiss()
    return
  }

  const range =
    g.anchor_index.value === g.focus_index.value
      ? (g.matchRangeAt(g.anchor_index.value) ?? {
          lo: g.anchor_index.value,
          hi: g.anchor_index.value
        })
      : orderedRange(g.anchor_index.value, g.focus_index.value)

  g.commitRange(range)
}

function resetTouch(g: Gesture) {
  g.anchor_index.value = null
  g.focus_index.value = null
  g.touch_selecting = false
  g.touch_point.value = null
  g.tap = null
}

function commitTouch(g: Gesture) {
  cancelLongPress(g)

  if (g.touch_selecting && g.anchor_index.value !== null && g.focus_index.value !== null) {
    const range = orderedRange(g.anchor_index.value, g.focus_index.value)
    g.commitRange(range)
    g.suppress_gesture_click = true
  } else if (g.tap && g.tap.index !== null) {
    const range = committedContains(g, g.tap.index)
      ? g.committed.value!
      : (g.matchRangeAt(g.tap.index) ?? { lo: g.tap.index, hi: g.tap.index })
    g.commitRange(range)
    g.suppress_gesture_click = true
  } else if (g.tap) {
    g.committed.value = null
    g.onDismiss()
  }

  resetTouch(g)
}

function pointerUp(g: Gesture, event: PointerEvent) {
  if (event.pointerType === 'touch') {
    commitTouch(g)
    return
  }

  if (g.anchor_index.value === null) return

  commitDrag(g)
  g.anchor_index.value = null
}

function pointerCancel(g: Gesture) {
  if (!g.touch_selecting) g.onManualScroll?.()

  cancelLongPress(g)
  resetTouch(g)
}

function pointerLeave(g: Gesture) {
  if (g.anchor_index.value !== null) return

  g.focus_index.value = null
}

export function useWordGesture(options: WordGestureOptions) {
  const g: Gesture = {
    ...options,
    focus_index: ref(null),
    anchor_index: ref(null),
    committed: ref(null),
    touch_point: ref(null),
    press_on_committed: false,
    tap: null,
    touch_selecting: false,
    long_press_timer: null,
    suppress_gesture_click: false
  }

  const blockScroll = (event: TouchEvent) => blockScrollWhileSelecting(g, event)
  const swallowClick = (event: MouseEvent) => swallowGestureClick(g, event)
  const disarmClick = () => disarmGestureClick(g)

  onMounted(() => {
    g.content.value?.addEventListener('touchmove', blockScroll, { passive: false })
    window.addEventListener('click', swallowClick, true)
    window.addEventListener('pointerdown', disarmClick, true)
  })

  onBeforeUnmount(() => {
    g.content.value?.removeEventListener('touchmove', blockScroll)
    window.removeEventListener('click', swallowClick, true)
    window.removeEventListener('pointerdown', disarmClick, true)
    cancelLongPress(g)
  })

  return {
    focus_index: g.focus_index,
    anchor_index: g.anchor_index,
    committed: g.committed,
    touch_point: g.touch_point,
    onPointerDown: (event: PointerEvent) => pointerDown(g, event),
    onPointerMove: (event: PointerEvent) => pointerMove(g, event),
    onPointerUp: (event: PointerEvent) => pointerUp(g, event),
    onPointerLeave: () => pointerLeave(g),
    onPointerCancel: () => pointerCancel(g)
  }
}
