import type { Axis, Ride, Row } from './arrangement'
import type { Hold, Travel } from './hold'
import {
  graspBeside,
  graspBox,
  nearestStop,
  rawAfter,
  rawHolding,
  trackAlong,
  tracksOf,
  type Grasp
} from './row-geometry'
import type { Track } from './track'
import { useTrackScroll } from './track-scroll'

type LatestRide = () => Ride | null | undefined

type Pulled = { axis: Axis; track: Track | null }

const AXIS_LOCK = 4

export function useTrackInput(row: () => Row | null) {
  const { scroll, stop: stopScroll } = useTrackScroll(row)

  function holdBox(latestRide: LatestRide, x: number): Hold | null {
    const ride = latestRide()

    if (!ride) return null

    stopScroll()

    const raw = ride.row.x.hold()
    const grasp = graspBox(ride, { x, raw })

    return holdOn(ride.row, latestRide, grasp)
  }

  function holdCloth(x: number): Hold | null {
    const offered = row()

    if (!offered) return null

    stopScroll()

    const stop = nearestStop(offered, x)
    const raw = offered.x.hold()
    const grasp = graspBeside({ row: offered, stop }, { x, raw })

    function latestRide(): Ride | null {
      const latest = row()

      return latest && { row: latest, stop }
    }

    return holdOn(offered, latestRide, grasp)
  }

  return { holdBox, holdCloth, scroll }
}

function holdOn(row: Row, latestRide: LatestRide, grasp: Grasp): Hold {
  const tracks = tracksOf(row)
  const raw_y = row.y?.track.hold() ?? 0

  let pulled: Pulled | null = null

  function carry(travel: Travel) {
    const ride = latestRide()

    if (!ride) return

    pulled ??= pulledBy(travel, ride.row)

    if (!pulled?.track) return

    const raw = pulled.axis === 'y' ? rawUpOrDown(ride.row, travel) : rawAcross(ride, travel)
    pulled.track.pullTo(raw)
  }

  function rawAcross(ride: Ride, { x }: Travel): number {
    return rawHolding(ride, grasp, x)
  }

  function rawUpOrDown(latest: Row, { dy }: Travel): number {
    return rawAfter(latest, 'y', { raw: raw_y, distance: -dy })
  }

  function isOn(): boolean {
    const ride = latestRide()
    const latest = ride ? tracksOf(ride.row) : []

    return latest.length === tracks.length && latest.every((track) => tracks.includes(track))
  }

  function letGo() {
    if (pulled) pulled.track?.letGo()
    else giveBack()
  }

  function giveBack() {
    for (const track of tracks) track.goBack()
  }

  return { isOn, carry, letGo, giveBack }
}

function pulledBy({ dx, dy }: Travel, row: Row): Pulled | null {
  const across = Math.abs(dx)
  const up_or_down = Math.abs(dy)

  if (Math.max(across, up_or_down) < AXIS_LOCK) return null

  const axis = up_or_down > across ? 'y' : 'x'
  const pulled = trackAlong(row, axis)

  for (const track of tracksOf(row)) if (track !== pulled) track.goBack()

  return { axis, track: pulled }
}
