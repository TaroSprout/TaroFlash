import type { Ref } from 'vue'
import { cashAward, dealAward, pushBackAward } from '@/utils/animations/payout-awards'
import { emitSfx } from '@/sfx/bus'
import type { MotionHandle } from '@/utils/motion/types'
import { dealSfx } from '../payout'
import type { StackOrder } from './use-stack-order'
import type { StackPoses } from './use-stack-poses'

type StackDealOptions = {
  order: StackOrder
  poses: StackPoses
  dealt: Ref<boolean>
  cashing: Ref<boolean>
}

export function useStackDeal({ order, poses, dealt, cashing }: StackDealOptions) {
  let handles: MotionHandle[] = []

  function run(motions: MotionHandle[]) {
    handles = motions

    return drain()
  }

  function drain(): Promise<void> {
    const finished = handles.map(({ done }) => done)

    return Promise.all(finished).then(() =>
      handles.length > finished.length ? drain() : undefined
    )
  }

  function deal() {
    order.clear()

    const motions = poses.play((index, stack) => dealAward(index, stack, () => arrive(index)))

    return run(motions).then(settleDeal)
  }

  function settleDeal() {
    if (cashing.value) return

    dealt.value = true
    poses.release()
  }

  function arrive(index: number) {
    const key = order.keyAt(index)
    const deal_sfx = dealSfx(index)

    order.toFront(key)
    emitSfx(deal_sfx)

    const pushed = poses.settle(pushBackAward, key)

    handles.push(...pushed)
  }

  function cash() {
    cashing.value = true

    order.complete()
    poses.place()

    const motions = poses.play((index, stack) => {
      const key = order.keyAt(index)
      const depth = order.depthOf(key)

      return cashAward(index, depth, stack)
    })

    return run(motions)
  }

  function cancel() {
    for (const handle of handles) handle.cancel()

    handles = []
  }

  return { deal, cash, cancel }
}
