import { onBeforeUnmount, onMounted, ref, type Ref, type ShallowRef } from 'vue'
import { emitSfx } from '@/sfx/bus'
import { tap as hapticTap } from '@/platform/haptics'
import { orderedRange, wordIndexAt, type WordRange } from './word-geometry'

// How far a touch may drift between press and release and still count as a tap
// rather than a scroll/page-turn. Past this the finger is panning, not picking
// a word.
const TAP_SLOP = 10

// A still press this long arms range-select: the host stops scrolling and the
// drag extends the selection word by word instead of panning. A touch shorter
// than this (or one that drifts first) stays a tap-or-scroll. Kept just under the
// ~500ms native long-press so it feels responsive without firing on a quick tap.
const LONG_PRESS_MS = 400

export type WordGestureOptions = {
  content: Readonly<ShallowRef<HTMLElement | null>>
  matchRangeAt: (index: number) => WordRange | null
  commitRange: (range: WordRange) => void
  onDismiss: () => void
  onManualScroll?: () => void
}

type Gesture = WordGestureOptions & {
  // The word under the pointer (hover) or, while dragging, the focus end of the
  // range. `anchor_index` is the fixed end of a drag — null when not dragging.
  // `committed` is the released range, kept lit while its popover is open.
  focus_index: Ref<number | null>
  anchor_index: Ref<number | null>
  committed: Ref<WordRange | null>
  // While an armed touch drag is extending the range, the finger's live viewport
  // position — drives the preview bubble that trails the finger. Null whenever no
  // armed touch selection is in flight, so the bubble shows on coarse pointers only.
  touch_point: Ref<{ x: number; y: number } | null>
  // A mouse press landed inside the standing selection: released without a drag,
  // it closes the selection instead of reopening it.
  press_on_committed: boolean
  // A touch in flight: where it landed and which word, held until release decides
  // tap-vs-scroll. Plain (non-reactive) state — it never drives a pill directly.
  // `touch_selecting` flips true once a long-press arms range-select; from there
  // the drag extends the range and the host no longer scrolls. The timer is the
  // pending arm, cleared the moment the finger drifts or lifts.
  tap: { x: number; y: number; index: number | null } | null
  touch_selecting: boolean
  long_press_timer: ReturnType<typeof setTimeout> | null
  // A committed touch tap is trailed by a browser compatibility `click`. That click
  // can land on the just-opened term surface (over the tap point) and act on it the
  // same frame. Arm a one-shot swallow on commit so the trailing click is eaten
  // wherever it lands. The trailing click sometimes never fires — a scroll (or the
  // surface swapping the element under the finger) makes the browser cancel it —
  // so a fresh `pointerdown` also disarms the flag, or it would stay armed and eat
  // the next genuine tap (the first action tap).
  suppress_gesture_click: boolean
}

// Once a long-press has armed range-select the finger is extending the range,
// not scrolling/page-turning — so swallow the native scroll. Touch scrolling can
// only be killed from a non-passive `touchmove`; a pointer-event `preventDefault`
// won't do it, which is why this is a native listener rather than `@pointermove`.
function blockScrollWhileSelecting(g: Gesture, event: TouchEvent) {
  if (g.touch_selecting) event.preventDefault()
}

// A pointer tap inside the host is a word selection, not a click — yet the
// browser still fires a compatibility `click` after `pointerup`. Swallow it in
// the capture phase (before document-level handlers run) so a just-opened term
// surface's outside-click dismiss never mistakes the selecting tap for a dismiss.
// A committed touch arms `suppress_gesture_click` so its trailing click is eaten
// even when it lands on the mobile sheet backdrop, which sits outside `content`.
function swallowGestureClick(g: Gesture, event: MouseEvent) {
  if (g.suppress_gesture_click) {
    g.suppress_gesture_click = false
    event.stopPropagation()
    return
  }

  if (g.content.value?.contains(event.target as Node)) event.stopPropagation()
}

// A fresh press starts a new gesture, so any trailing click still owed by the
// previous tap is moot — drop the armed swallow before it can eat this gesture's
// click. (The selecting tap's own pointerdown runs before the flag is armed, so
// this is a harmless no-op there.)
function disarmGestureClick(g: Gesture) {
  g.suppress_gesture_click = false
}

/** Whether `index` falls inside the current standing selection. */
function committedContains(g: Gesture, index: number): boolean {
  const range = g.committed.value
  return range !== null && index >= range.lo && index <= range.hi
}

function cancelLongPress(g: Gesture) {
  if (g.long_press_timer === null) return

  clearTimeout(g.long_press_timer)
  g.long_press_timer = null
}

// The long-press fired with the finger still on its word: arm range-select. The
// pill lights on the anchor word and the drag now extends it; a haptic tick plus
// a `tap_05` tick confirm the first word joined (vibrate is a no-op where the API
// is absent, e.g. iOS Safari).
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

// A touch defers to release or to a long-press: remember where it landed and
// which word (null when it missed every word), and start the arm timer. Until it
// fires the gesture stays the host's own scroll/page-turn; a drift past the slop
// cancels it (trackTap). An empty-space press is still recorded so release can
// tell a stationary tap-to-deselect from a scroll, but it can't arm a range.
function beginTap(g: Gesture, event: PointerEvent) {
  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)
  g.tap = { x: event.clientX, y: event.clientY, index }
  if (index !== null) g.long_press_timer = setTimeout(() => armTouchSelection(g), LONG_PRESS_MS)
}

function beginDrag(g: Gesture, event: PointerEvent) {
  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)

  // A press on empty space is a click outside the selection, as a touch tap is.
  if (index === null) {
    if (g.committed.value) {
      g.committed.value = null
      g.onDismiss()
    }
    return
  }

  g.press_on_committed = committedContains(g, index)
  g.committed.value = null

  // Capture is best-effort: it rejects a non-active pointer, as synthetic test events are.
  event.preventDefault()
  try {
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  } catch {
    // no capture — the drag still tracks while the pointer stays over the host
  }

  g.anchor_index.value = index
  g.focus_index.value = index
}

function pointerDown(g: Gesture, event: PointerEvent) {
  const begin = event.pointerType === 'touch' ? beginTap : beginDrag
  begin(g, event)
}

// While armed, follow the finger word by word, holding the last extent over gaps
// (translation gloss, padding) so the range doesn't collapse between words. Each
// new word ticks `tap_05`, so the range audibly ratchets as words join or leave.
function extendTouchSelection(g: Gesture, event: PointerEvent) {
  // Update every move, not every word, or the preview bubble stutters.
  g.touch_point.value = { x: event.clientX, y: event.clientY }

  const index = wordIndexAt(g.content.value, event.clientX, event.clientY)

  if (index === null || index === g.focus_index.value) return

  g.focus_index.value = index
  emitSfx('gesture.tick')
}

// Pre-arm, a touch that travels past the slop is a scroll/page-turn, not a
// tap — forget it (and the pending arm) so release selects nothing. Once
// armed, the same travel extends the range instead.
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

  // Ignore gaps mid-drag, or the range collapses instead of holding its last extent.
  if (g.anchor_index.value !== null) {
    if (index !== null && index !== g.focus_index.value) {
      g.focus_index.value = index
      emitSfx('gesture.tick')
    }
    return
  }

  // A committed selection owns the pill while its popover is open.
  if (g.committed.value) return

  if (index !== g.focus_index.value) g.focus_index.value = index
}

// Release commits the in-progress drag as the standing selection. A click
// (anchor === focus) on a matched word selects the whole matched phrase; a real
// drag commits exactly what the pointer swept, even across a match.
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

// Release ends the touch gesture. An armed long-press drag commits its current
// extent as a fresh range. A stationary tap on a word either reopens the standing
// selection it lands inside (the whole phrase, untouched) or starts a fresh
// single-word one. A stationary tap on empty space is a click outside the
// selection, so it clears it. A scroll/page-turn (drift past the slop nulls
// `tap`) commits nothing and leaves the selection lit. The range refs then clear
// so the committed pill — not a lingering hover — is what stays lit.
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

// A scroll/page-turn the host claims (or any aborted touch) fires pointercancel:
// drop the pending tap and disarm so nothing commits on the absent release.
function pointerCancel(g: Gesture) {
  // A cancel is the host taking the touch for a scroll, unless range-select armed it.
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
