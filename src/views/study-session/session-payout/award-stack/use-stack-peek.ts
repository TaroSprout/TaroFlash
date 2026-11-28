import type { Ref } from 'vue'
import { peekAward } from '@/utils/animations/payout-awards'
import { emitHoverSfx } from '@/sfx/bus'
import type { MotionHandle } from '@/utils/motion/types'
import type { StackOrder } from './use-stack-order'
import type { StackPoses } from './use-stack-poses'

type StackPeekOptions = {
  order: StackOrder
  poses: StackPoses
  raised_key: Ref<string | undefined>
  busy: Ref<boolean>
  dealt: Ref<boolean>
  cashing: Ref<boolean>
}

export type StackPeek = ReturnType<typeof useStackPeek>

export function useStackPeek({ order, poses, raised_key, busy, dealt, cashing }: StackPeekOptions) {
  const peeking = new Set<MotionHandle>()

  let epoch = 0

  function canPeek() {
    return dealt.value && !cashing.value && !busy.value
  }

  function point(key: string, event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !canPeek()) return

    const next = order.depthOf(key) > 0 ? key : undefined

    raise(next)
  }

  function leave(key: string) {
    if (!canPeek() || raised_key.value !== key) return

    raise(undefined)
  }

  function raise(next: string | undefined) {
    const prev = raised_key.value

    if (next === prev) return

    raised_key.value = next
    if (next) emitHoverSfx('ui.hover')

    for (const key of [prev, next]) if (key) repose(key)
  }

  function repose(key: string) {
    const ticket = epoch
    const handle = poses.moveOne(key, peekAward)

    peeking.add(handle)
    handle.done.then(() => finish(handle, key, ticket))
  }

  function finish(handle: MotionHandle, key: string, ticket: number) {
    peeking.delete(handle)
    settled(key, ticket)
  }

  function settled(key: string, ticket: number) {
    if (ticket !== epoch || busy.value || raised_key.value === key) return

    poses.release()
  }

  function drop() {
    raised_key.value = undefined
  }

  function cancel() {
    epoch++

    for (const handle of peeking) handle.cancel()

    peeking.clear()
  }

  return { point, leave, drop, cancel }
}
