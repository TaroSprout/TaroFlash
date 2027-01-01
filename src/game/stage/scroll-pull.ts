import type { Axis, Row } from './arrangement'
import { rawAfter, tracksOf } from './row-geometry'
import type { Track } from './track'

type Pulled = { track: Track; raw: number }

type Pull = { axis: Axis; track: Track; distance: number }

export function scrollPull(row: () => Row | null) {
  let pulled: Pulled | null = null

  function pullBy(offered: Row, { axis, track, distance }: Pull): boolean {
    if (pulled && pulled.track !== track) letGo()

    const raw = pulled ? pulled.raw : track.hold()
    const next = rawAfter(offered, axis, { raw, distance })
    const held_in = track.selected_stop.value

    pulled = { track, raw: next }
    track.pullTo(next)

    const has_given = track.selected_stop.value !== held_in

    if (has_given) goBack()

    return has_given
  }

  function step(track: Track, by: number) {
    forget()
    track.step?.(by)
  }

  function goBack() {
    const track = pulled?.track

    forget()
    track?.goBack()
  }

  function letGo() {
    const offered = row()
    const track = pulled?.track

    forget()

    if (track && offered && tracksOf(offered).includes(track)) track.letGo()
  }

  function forget() {
    pulled = null
  }

  return { pullBy, step, letGo, forget }
}
