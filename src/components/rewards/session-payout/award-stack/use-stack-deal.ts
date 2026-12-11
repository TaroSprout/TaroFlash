import type { Ref } from 'vue'
import { dealAward, pushBackAward } from '@/utils/animations/payout-awards'
import { cashAward } from '@/utils/animations/payout-cash'
import { emitSfx } from '@/sfx/bus'
import { createMotionGroup } from '@/utils/motion/motion-group'
import { dealSfx } from '../payout'
import type { StackOrder } from './use-stack-order'
import type { StackMove, StackPoses } from './use-stack-poses'

type StackDealOptions = {
  order: StackOrder
  poses: StackPoses
  dealt: Ref<boolean>
  cashing: Ref<boolean>
}

export function useStackDeal({ order, poses, dealt, cashing }: StackDealOptions) {
  const motions = createMotionGroup()

  function track(moves: StackMove[]) {
    return moves.map(({ animation, el }) => motions.track(el, animation))
  }

  function run(moves: StackMove[]) {
    motions.reset()
    track(moves)

    return motions.drain()
  }

  function deal() {
    order.clear()

    const moves = poses.play((index, stack) => dealAward(index, stack, () => arrive(index)))

    return run(moves).then(settleDeal)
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

    track(pushed)
  }

  function cash() {
    cashing.value = true

    order.complete()
    poses.place()

    const moves = poses.play((index, stack) => {
      const key = order.keyAt(index)
      const depth = order.depthOf(key)

      return cashAward(index, depth, stack)
    })

    return run(moves)
  }

  function cancel() {
    motions.handBackAll()
  }

  return { deal, cash, cancel }
}
