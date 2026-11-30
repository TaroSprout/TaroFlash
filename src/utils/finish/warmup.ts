import { finishPasses, type FinishName, type FinishPass } from './finishes'
import type { FinishRenderer } from './programs'
import type { FrameHost } from './host'

type WarmStep = readonly [FinishName, FinishPass]

type WarmDeps = {
  host: FrameHost
  renderer: () => FinishRenderer | null
}

type WarmState = {
  deps: WarmDeps
  counts: Map<FinishName, number>
  queue: WarmStep[]
  frame: number | null
  ticket: number
}

export type WarmQueue = {
  add: (finishes: readonly FinishName[]) => void
  remove: (finishes: readonly FinishName[]) => void
  resume: () => void
  stop: () => void
}

function stepsOf(finish: FinishName) {
  return finishPasses(finish).map((pass): WarmStep => [finish, pass])
}

function halt(state: WarmState) {
  if (state.frame !== null) state.deps.host.cancelFrame(state.frame)

  state.frame = null
  state.ticket += 1
}

function schedule(state: WarmState) {
  if (state.frame !== null || state.queue.length === 0) return

  const ticket = state.ticket
  state.frame = state.deps.host.requestFrame(() => tick(state, ticket))
}

function tick(state: WarmState, ticket: number) {
  if (ticket !== state.ticket) return

  const renderer = state.deps.renderer()
  const next = state.queue[0]
  state.frame = null

  if (!renderer || !next) return

  if (renderer.prepare(...next)) state.queue.shift()

  schedule(state)
}

function enlist(state: WarmState, finish: FinishName) {
  const count = state.counts.get(finish) ?? 0
  state.counts.set(finish, count + 1)

  if (count > 0) return

  const steps = stepsOf(finish)
  state.queue.push(...steps)
}

function add(state: WarmState, finishes: readonly FinishName[]) {
  new Set(finishes).forEach((finish) => enlist(state, finish))

  schedule(state)
}

function drop(state: WarmState, finish: FinishName) {
  const count = state.counts.get(finish)

  if (count === undefined) return

  if (count > 1) {
    state.counts.set(finish, count - 1)
    return
  }

  state.counts.delete(finish)
  state.queue = state.queue.filter(([queued]) => queued !== finish)
}

function remove(state: WarmState, finishes: readonly FinishName[]) {
  new Set(finishes).forEach((finish) => drop(state, finish))

  if (state.queue.length === 0) halt(state)
}

function resume(state: WarmState) {
  halt(state)
  state.queue = [...state.counts.keys()].flatMap(stepsOf)
  schedule(state)
}

function stop(state: WarmState) {
  halt(state)
  state.counts.clear()
  state.queue = []
}

export function createWarmQueue(deps: WarmDeps): WarmQueue {
  const state: WarmState = { deps, counts: new Map(), queue: [], frame: null, ticket: 0 }

  return {
    add: (finishes) => add(state, finishes),
    remove: (finishes) => remove(state, finishes),
    resume: () => resume(state),
    stop: () => stop(state)
  }
}
