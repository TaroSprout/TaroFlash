import type { Arrangement, Ride } from './arrangement'
import { rawHolding } from './raw-holding'
import type { Track } from './track'
import { useTrackScroll } from './track-scroll'

type Held = { track: Track; grip: number; offset: number }

export function useTrackInput(arrangement: () => Arrangement) {
  const track_scroll = useTrackScroll(arrangement)

  let held: Held | null = null

  function pickUp({ track, lookAt }: Ride, x: number) {
    track_scroll.stop()

    const raw = track.hold()
    const look = lookAt(raw)

    held = { track, grip: (x - look.x) / look.scale, offset: 0 }
  }

  function pickUpBeside({ track, lookAt }: Ride, x: number) {
    track_scroll.stop()

    const raw = track.hold()

    held = { track, grip: 0, offset: x - lookAt(raw).x }
  }

  function carry(ride: Ride, x: number) {
    if (!held) return

    const { track, grip, offset } = held
    const raw = rawHolding(ride, { grip, x: x - offset })

    track.pullTo(raw)
  }

  function letGo() {
    held?.track.letGo()
    held = null
  }

  function giveBack() {
    held?.track.goBack()
    held = null
  }

  function scroll(event: WheelEvent) {
    if (!held) track_scroll.scroll(event)
  }

  return { pickUp, pickUpBeside, carry, letGo, giveBack, scroll }
}
