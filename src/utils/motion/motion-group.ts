import type { gsap } from 'gsap'
import { handBack, settled } from './interrupt'

type Member = {
  animation: gsap.core.Animation
  target: HTMLElement
  finished: Promise<void>
}

export function createMotionGroup() {
  let members: Member[] = []

  function track(target: HTMLElement, animation: gsap.core.Animation) {
    const finished = settled(animation)

    members.push({ animation, target, finished })

    return finished
  }

  function drain(): Promise<void> {
    const finished = members.map((member) => member.finished)

    return Promise.all(finished).then(() =>
      members.length > finished.length ? drain() : undefined
    )
  }

  function handBackAll() {
    for (const { animation, target } of members) handBack(animation, target)

    members = []
  }

  function reset() {
    members = []
  }

  return { track, drain, handBackAll, reset }
}
