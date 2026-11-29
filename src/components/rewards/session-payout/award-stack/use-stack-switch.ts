import type { Ref } from 'vue'
import { liftAward, swapAward } from '@/utils/animations/payout-awards'
import { emitSfx } from '@/sfx/bus'
import { useMotionStore } from '@/stores/motion'
import { createMotionGroup } from '@/utils/motion/motion-group'
import type { StackOrder } from './use-stack-order'
import type { StackPeek } from './use-stack-peek'
import type { StackMove, StackPoses } from './use-stack-poses'

type StackSwitchOptions = {
  order: StackOrder
  poses: StackPoses
  peek: StackPeek
  busy: Ref<boolean>
  cashing: Ref<boolean>
}

export function useStackSwitch({ order, poses, peek, busy, cashing }: StackSwitchOptions) {
  const motion_store = useMotionStore()

  const motions = createMotionGroup()

  let epoch = 0

  function isTappable(key: string) {
    return !cashing.value && !busy.value && order.depthOf(key) > 0
  }

  function tap(key: string) {
    if (!isTappable(key)) return

    emitSfx('payout.switch')
    peek.drop()

    if (motion_store.prefers_reduced_motion) return snapTo(key)

    lift(key)
  }

  function snapTo(key: string) {
    order.toFront(key)
    poses.place()
    poses.release()
  }

  function lift(key: string) {
    const el = poses.cardOf(key)
    const ticket = epoch
    const animation = liftAward(el.offsetWidth)(el)

    busy.value = true
    motions.reset()
    void motions.track(el, animation).then(() => land(key, ticket))
  }

  function land(key: string, ticket: number) {
    if (ticket !== epoch) return

    order.toFront(key)
    motions.reset()

    const finished = poses.settle(swapAward).map(track)

    void Promise.all(finished).then(() => rest(ticket))
  }

  function track({ animation, el }: StackMove) {
    return motions.track(el, animation)
  }

  function rest(ticket: number) {
    if (ticket !== epoch) return

    busy.value = false
    poses.release()
  }

  function cancel() {
    epoch++
    busy.value = false

    motions.handBackAll()
  }

  return { isTappable, tap, cancel }
}
