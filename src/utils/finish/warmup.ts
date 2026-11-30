import { finishPasses, type FinishName, type FinishPass } from './finishes'
import type { FinishRenderer } from './programs'
import type { FrameHost } from './scheduler'

type WarmStep = readonly [FinishName, FinishPass]

type WarmOptions = {
  host: FrameHost
  renderer: () => FinishRenderer | null
}

function queueOf(finishes: readonly FinishName[]) {
  const unique = [...new Set(finishes)]

  return unique.flatMap((finish) => finishPasses(finish).map((pass): WarmStep => [finish, pass]))
}

export function warmPrograms(finishes: readonly FinishName[], options: WarmOptions) {
  const queue = queueOf(finishes)
  let frame: number | null = null

  function tick() {
    const renderer = options.renderer()
    const next = queue[0]
    frame = null

    if (!renderer || !next) return

    if (renderer.prepare(...next)) queue.shift()

    if (queue.length === 0) return

    frame = options.host.requestFrame(tick)
  }

  frame = options.host.requestFrame(tick)

  return () => {
    if (frame !== null) options.host.cancelFrame(frame)
    frame = null
  }
}
