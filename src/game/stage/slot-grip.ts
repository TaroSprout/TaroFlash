import type { SelectedStop } from './selected-stop'
import type { SlotPull } from './slot-pull'
import type { SlotSlide } from './slot-slide'
import type { TrackPosition } from './track-position'

type SlotGripOptions = {
  position: TrackPosition
  selection: SelectedStop
  pull: SlotPull
  slide: SlotSlide
}

export function slotGrip({ position, selection, pull, slide }: SlotGripOptions) {
  const { selected_stop, lastStop } = selection

  function hold(): number {
    const raw = position.raw()
    const next = position.stopAhead()

    pull.grab(raw)
    slide.slideInto(next)

    return raw
  }

  function pullTo(raw: number) {
    const way = pull.pullTo(raw)
    const next = selected_stop.value + way

    if (way === 0 || next < 0 || next > lastStop()) return slide.draw()

    pull.giveWay()
    slide.slideInto(next)
  }

  function letGo() {
    const speed = pull.speed()
    const stop = selected_stop.value + pull.stopsCarried(speed)

    pull.release()
    slide.slideInto(stop, { speed })
  }

  function step(by: number) {
    pull.release()
    slide.slideInto(selected_stop.value + by)
  }

  return { hold, pullTo, letGo, step }
}
