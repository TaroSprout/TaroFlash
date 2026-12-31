import type { Ride, Row } from './arrangement'
import type { Hold } from './hold'
import { graspBeside, graspBox, nearestStop, rawHolding, type Grasp } from './row-geometry'
import type { Track } from './track'
import { useTrackScroll } from './track-scroll'

type LatestRide = () => Ride | null | undefined

export function useTrackInput(row: () => Row | null) {
  const { scroll, stop: stopScroll } = useTrackScroll(row)

  function holdBox(latestRide: LatestRide, x: number): Hold | null {
    const ride = latestRide()

    if (!ride) return null

    stopScroll()

    const { track } = ride.row
    const raw = track.hold()
    const grasp = graspBox(ride, { x, raw })

    return holdOn(track, latestRide, grasp)
  }

  function holdCloth(x: number): Hold | null {
    const offered = row()

    if (!offered) return null

    stopScroll()

    const { track } = offered
    const stop = nearestStop(offered, x)
    const raw = track.hold()
    const grasp = graspBeside({ row: offered, stop }, { x, raw })

    function latestRide(): Ride | null {
      const latest = row()

      return latest && { row: latest, stop }
    }

    return holdOn(track, latestRide, grasp)
  }

  return { holdBox, holdCloth, scroll }
}

function holdOn(track: Track, latestRide: LatestRide, grasp: Grasp): Hold {
  function carry({ x }: { x: number }) {
    const ride = latestRide()

    if (!ride) return

    const raw = rawHolding(ride, grasp, x)
    track.pullTo(raw)
  }

  return {
    isOn: () => latestRide()?.row.track === track,
    carry,
    letGo: () => track.letGo(),
    giveBack: () => track.goBack()
  }
}
