import type { gsap } from 'gsap'
import type { Ref, ShallowRef } from 'vue'
import {
  peekPose,
  placeAward,
  releaseAward,
  stackPose,
  type AwardPose,
  type AwardStack
} from '@/utils/animations/payout-awards'
import type { Play } from '@/utils/motion/transition'
import type { StackOrder } from './use-stack-order'

type StackPosesOptions = {
  order: StackOrder
  section: Readonly<ShallowRef<HTMLElement | null>>
  cards: Readonly<ShallowRef<HTMLElement[] | null>>
  raised_key: Ref<string | undefined>
}

export type StackPoses = ReturnType<typeof useStackPoses>

export type StackMove = {
  animation: gsap.core.Animation
  el: HTMLElement
}

export function useStackPoses({ order, section, cards, raised_key }: StackPosesOptions) {
  function cardOf(key: string) {
    const index = order.domIndexOf(key)

    return cards.value![index]!
  }

  function measure(): AwardStack {
    const els = cards.value ?? []
    const [first, second] = els
    const peek = first && second ? second.offsetTop - first.offsetTop : 0
    const stage = offstageDistance(section.value)

    return { count: els.length, peek, stage }
  }

  function offstageDistance(el: HTMLElement | null) {
    const stage = el?.offsetParent

    if (!el || !stage) return 0

    return stage.clientHeight - el.offsetTop
  }

  function poseOf(key: string, stack: AwardStack): AwardPose {
    const index = order.domIndexOf(key)
    const depth = order.depthOf(key)
    const pose = stackPose(index, depth, stack)

    return key === raised_key.value ? peekPose(pose) : pose
  }

  function play(build: (index: number, stack: AwardStack) => Play): StackMove[] {
    const stack = measure()
    const els = cards.value ?? []

    return els.map((el, index) => ({ animation: build(index, stack)(el), el }))
  }

  function settle(build: (pose: AwardPose) => Play, skip?: string): StackMove[] {
    const stack = measure()
    const keys = order.order.value.filter((key) => key !== skip)

    return keys.map((key) => moveTo(key, stack, build))
  }

  function moveOne(key: string, build: (pose: AwardPose) => Play) {
    const stack = measure()

    return moveTo(key, stack, build)
  }

  function moveTo(key: string, stack: AwardStack, build: (pose: AwardPose) => Play): StackMove {
    const pose = poseOf(key, stack)
    const el = cardOf(key)

    return { animation: build(pose)(el), el }
  }

  function place() {
    const stack = measure()

    for (const key of order.order.value) {
      const pose = poseOf(key, stack)
      const el = cardOf(key)

      placeAward(el, pose)
    }
  }

  function release() {
    const stack = measure()

    for (const key of order.order.value) {
      const pose = poseOf(key, stack)
      const el = cardOf(key)

      releaseAward(el, pose)
    }
  }

  return { cardOf, play, settle, moveOne, place, release }
}
