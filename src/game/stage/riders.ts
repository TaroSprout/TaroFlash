import { useMotionStore } from '@/stores/motion'
import type { Arrangement, StageObject } from './arrangement'
import { seatRider, type Rider } from './rider'

export function useRiders() {
  const motion = useMotionStore()
  const els = new Map<string, HTMLElement>()
  const riders = new Map<string, Rider>()

  function keepEl(id: string, el: unknown) {
    if (el instanceof HTMLElement) els.set(id, el)
    else remove(id)
  }

  function remove(id: string) {
    riders.get(id)?.leave()

    riders.delete(id)
    els.delete(id)
  }

  function seat({ id, ride }: StageObject) {
    const el = els.get(id)
    const rider = riders.get(id)

    if (!el || !ride || rider?.isOn(ride)) return

    if (!rider) {
      const seated = seatRider(el, ride)
      riders.set(id, seated)
    } else if (motion.prefers_reduced_motion) rider.jumpTo(ride)
    else rider.blendTo(ride)
  }

  function ride(arrangement: Arrangement) {
    for (const object of arrangement) seat(object)
    for (const object of arrangement) object.ride?.track.refit()
  }

  return { keepEl, ride }
}
