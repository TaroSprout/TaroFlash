import type { Arrangement, Ride } from './arrangement'
import type { Hold } from './hold'
import { rawHolding } from './raw-holding'
import type { Track } from './track'
import { useTrackScroll } from './track-scroll'

type Grasp = { grip: number; offset: number }

export function useTrackInput(arrangement: () => Arrangement) {
  const { scroll, stop: stopScroll } = useTrackScroll(arrangement)

  function hold({ track, lookAt }: Ride, x: number): Hold {
    stopScroll()

    const raw = track.hold()
    const look = lookAt(raw)

    return holdOn(track, { grip: (x - look.x) / look.scale, offset: 0 })
  }

  function holdBeside({ track, lookAt }: Ride, x: number): Hold {
    stopScroll()

    const raw = track.hold()
    const look = lookAt(raw)

    return holdOn(track, { grip: 0, offset: x - look.x })
  }

  return { hold, holdBeside, scroll }
}

function holdOn(track: Track, { grip, offset }: Grasp): Hold {
  return {
    isOn: ({ ride }) => ride?.track === track,
    carry: ({ ride }, { x }) => {
      if (!ride) return

      const raw = rawHolding(ride, { grip, x: x - offset })
      track.pullTo(raw)
    },
    letGo: () => track.letGo(),
    giveBack: () => track.goBack()
  }
}
