export function createGsapTimelineMock() {
  const timelines = []

  function timeline() {
    const state = { calls: { to: [], call: [] }, killed: false, progress: 0, callbacks: {} }
    const finished = new Promise((resolve) => {
      queueMicrotask(() => {
        if (state.killed) return
        state.progress = 1
        resolve()
      })
    })
    const tl = {
      to: (...args) => {
        state.calls.to.push(args)
        return tl
      },
      fromTo: (...args) => {
        state.calls.to.push(args)
        return tl
      },
      set: () => tl,
      addLabel: () => tl,
      call: (fn, _params, position) => {
        state.calls.call.push({ fn, position })
        queueMicrotask(() => {
          if (!state.killed) fn()
        })
        return tl
      },
      eventCallback: (name, fn) => {
        if (fn === undefined) return state.callbacks[name]
        state.callbacks[name] = fn
        return tl
      },
      then: (cb) => finished.then(() => cb?.()),
      timeScale: () => tl,
      progress: () => state.progress,
      kill: () => {
        if (state.progress < 1 && !state.killed) {
          state.killed = true
          state.callbacks.onInterrupt?.()
        }
        return tl
      },
      state
    }
    timelines.push(tl)
    return tl
  }

  return {
    timeline,
    timelines,
    to: (...args) => timeline().to(...args),
    isTweening: () => false,
    set: () => {},
    context: () => ({ add: (build) => build(), revert: () => {} }),
    globalTimeline: { timeScale: () => 1 }
  }
}

export function motionStoreStub(overrides = {}) {
  return {
    tier: 'full',
    factors: { duration: 1, finish_live: 0, finish_resident: 0 },
    prefers_reduced_motion: false,
    has_coarse_pointer: false,
    quiet: false,
    ...overrides // callers override the default useMotionStore() shape per test
  }
}
