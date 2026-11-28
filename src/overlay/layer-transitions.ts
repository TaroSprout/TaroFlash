import type { Ref } from 'vue'
import { playEnter, playLeave } from '@/utils/animations/overlay'
import { popoverFade, popoverPopIn, popoverPopOut } from '@/utils/animations/popover'
import { doneWhenSettled, settled } from '@/utils/motion/interrupt'
import { centerMotion } from './placement/center'
import { sheetEnter, sheetLeave } from './placement/sheet'
import type { useAnchoredPlacement } from './placement/anchored'
import type { useDockedPlacement } from './placement/docked'
import type { LayerMotion, PlacementOption, ResolvedPlacement } from './types'

type TransitionHook = (el: Element, done: () => void) => void

type AnchoredHandle = ReturnType<typeof useAnchoredPlacement>

type DockedHandle = ReturnType<typeof useDockedPlacement> | undefined

type LayerTransitionSource = {
  options: Readonly<Ref<PlacementOption>>
  resolved: Readonly<Ref<ResolvedPlacement>>
  is_center_base: boolean
  anchored: AnchoredHandle
  docked: DockedHandle
  motion: () => LayerMotion | undefined
}

function popIn(el: HTMLElement) {
  const pop = popoverPopIn(el)

  return settled(pop)
}

function enterAnchored(anchored: AnchoredHandle, el: HTMLElement, done: () => void) {
  const look = anchored.look.value

  if (!look.pop) {
    const fade = popoverFade(el, 0, 1, look.fade_ms)

    doneWhenSettled(fade, done)
    return
  }

  el.style.opacity = '0'
  void anchored
    .placed()
    .then(() => popIn(el))
    .then(() => done())
}

function leaveAnchored(anchored: AnchoredHandle, el: HTMLElement, done: () => void) {
  const look = anchored.look.value
  const run = look.pop ? popoverPopOut(el) : popoverFade(el, 1, 0, look.fade_ms)

  doneWhenSettled(run, done)
}

function enterDocked(
  docked: DockedHandle,
  layer_motion: LayerMotion | undefined,
  el: HTMLElement,
  done: () => void
) {
  el.style.opacity = '0'

  if (layer_motion) return void docked?.placed().then(() => handOff(layer_motion, el, done))

  void docked
    ?.placed()
    .then(() => popIn(el))
    .then(() => done())
}

function handOff(layer_motion: LayerMotion, el: HTMLElement, done: () => void) {
  el.style.opacity = ''
  layer_motion.enter(el, done)
}

function leaveDocked(layer_motion: LayerMotion | undefined, el: HTMLElement, done: () => void) {
  if (layer_motion) return layer_motion.leave(el, done)

  const pop = popoverPopOut(el)

  doneWhenSettled(pop, done)
}

export function useLayerTransitions(source: LayerTransitionSource): {
  onEnter: TransitionHook
  onLeave: TransitionHook
} {
  const { options, resolved, is_center_base, anchored, docked, motion } = source

  function onEnter(el: Element, done: () => void) {
    const html_el = el as HTMLElement
    const layer_motion = motion()

    if (resolved.value === 'docked') return enterDocked(docked, layer_motion, html_el, done)
    if (resolved.value === 'anchored') return enterAnchored(anchored, html_el, done)
    if (!is_center_base) return sheetEnter(html_el, done)

    const center_motion = centerMotion(options.value)
    const rise = playEnter(html_el, center_motion, resolved.value === 'sheet')

    doneWhenSettled(rise, done)
  }

  function onLeave(el: Element, done: () => void) {
    const html_el = el as HTMLElement
    const layer_motion = motion()

    if (resolved.value === 'docked') return leaveDocked(layer_motion, html_el, done)
    if (resolved.value === 'anchored') return leaveAnchored(anchored, html_el, done)
    if (!is_center_base) return sheetLeave(html_el, done)

    const center_motion = centerMotion(options.value)
    const fall = playLeave(html_el, center_motion, resolved.value === 'sheet')

    doneWhenSettled(fall, done)
  }

  return { onEnter, onLeave }
}
