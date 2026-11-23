import { onScopeDispose, watch, type Ref } from 'vue'

const DRAG_THRESHOLD = 5
const CLICK_SWALLOW_MS = 350

type DragState = {
  pointer_id: number
  start_x: number
  start_scroll: number
  dragging: boolean
}

function nearestSnapLeft(el: HTMLElement) {
  const style = getComputedStyle(el)
  const padding = parseFloat(style.scrollPaddingLeft) || 0
  const max = el.scrollWidth - el.clientWidth

  let best = el.scrollLeft
  let best_distance = Infinity

  for (const child of Array.from(el.children)) {
    const raw_target = (child as HTMLElement).offsetLeft - padding
    const capped = Math.min(raw_target, max)
    const target = Math.max(0, capped)
    const distance = Math.abs(target - el.scrollLeft)

    if (distance >= best_distance) continue

    best = target
    best_distance = distance
  }

  return best
}

function snapToNearest(el: HTMLElement) {
  const left = nearestSnapLeft(el)
  el.scrollTo({ left, behavior: 'smooth' })
}

function swallowNextClick(el: HTMLElement) {
  const timer = window.setTimeout(release, CLICK_SWALLOW_MS)

  function handler(e: Event) {
    e.stopPropagation()
    e.preventDefault()
    release()
  }

  function release() {
    el.removeEventListener('click', handler, { capture: true })
    clearTimeout(timer)
  }

  el.addEventListener('click', handler, { capture: true })
}

function preventDragStart(e: Event) {
  e.preventDefault()
}

export function useDragScroll(scroller: Ref<HTMLElement | null>) {
  const state: DragState = { pointer_id: -1, start_x: 0, start_scroll: 0, dragging: false }
  let attached: HTMLElement | null = null

  onScopeDispose(detach)

  function onPointerDown(e: PointerEvent) {
    if (!attached || e.pointerType !== 'mouse' || e.button !== 0 || state.pointer_id !== -1) return

    state.pointer_id = e.pointerId
    state.start_x = e.clientX
    state.start_scroll = attached.scrollLeft
    state.dragging = false

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  function onPointerMove(e: PointerEvent) {
    if (!attached || e.pointerId !== state.pointer_id) return

    const dx = e.clientX - state.start_x

    if (!state.dragging && Math.abs(dx) <= DRAG_THRESHOLD) return

    if (!state.dragging) {
      state.dragging = true
      attached.setAttribute('data-dragging', '')
      attached.style.scrollSnapType = 'none'
    }

    attached.scrollLeft = state.start_scroll - dx
  }

  function onPointerUp(e: PointerEvent) {
    if (e.pointerId !== state.pointer_id) return

    endDrag()
  }

  function endDrag() {
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    state.pointer_id = -1

    if (!attached || !state.dragging) return

    state.dragging = false
    attached.removeAttribute('data-dragging')
    attached.style.scrollSnapType = ''

    snapToNearest(attached)
    swallowNextClick(attached)
  }

  function detach() {
    endDrag()
    attached?.removeEventListener('pointerdown', onPointerDown)
    attached?.removeEventListener('dragstart', preventDragStart)
    attached = null
  }

  watch(
    scroller,
    (el) => {
      detach()

      if (!el) return

      attached = el
      el.addEventListener('pointerdown', onPointerDown)
      el.addEventListener('dragstart', preventDragStart)
    },
    { immediate: true, flush: 'post' }
  )
}
