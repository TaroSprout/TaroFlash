import engine from '@/sfx/engine'

const CHECK_MS = 400
const TRIES = 15

export function createReviver(onGiveUp: () => void) {
  let checking: ReturnType<typeof setTimeout> | undefined

  function revive(force: boolean) {
    stop()
    engine.unlock(force)
    checkClock(TRIES)
  }

  function watch() {
    if (checking === undefined) checkClock(TRIES)
  }

  function checkClock(tries: number) {
    const before = clock()

    checking = setTimeout(() => {
      checking = undefined

      if (document.visibilityState === 'hidden' || clock() > before) return
      if (tries === 0) return onGiveUp()

      engine.unlock(true)
      checkClock(tries - 1)
    }, CHECK_MS)
  }

  function stop() {
    clearTimeout(checking)
    checking = undefined
  }

  return { revive, watch, stop }
}

function clock(): number {
  return engine.context()?.currentTime ?? 0
}
