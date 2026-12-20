import { getTableName } from 'drizzle-orm'
import { expect, vi } from 'vite-plus/test'

export function watchProbe(engine, tables, member_id = 'member-a') {
  const run = vi.fn(async () => null)
  const listener = vi.fn()
  const unsubscribe = engine.reads.watch({ tables, run }, { member_id, args: [] }, listener)
  return { run, listener, unsubscribe, reruns: () => run.mock.calls.length - 1 }
}

export function watchProbes(engine, tables) {
  const probes = tables.map((table) => [getTableName(table), watchProbe(engine, [table])])
  let baseline = {}

  function counts() {
    return Object.fromEntries(probes.map(([name, probe]) => [name, probe.reruns()]))
  }

  function reruns() {
    const since = Object.entries(counts()).map(([name, count]) => [
      name,
      count - (baseline[name] ?? 0)
    ])
    return Object.fromEntries(since.filter(([, count]) => count > 0))
  }

  function reset() {
    baseline = counts()
  }

  return { reruns, reset }
}

export function watchTouched(engine, tables) {
  const probes = watchProbes(engine, tables)

  function names() {
    return Object.keys(probes.reruns()).sort()
  }

  return { names, reset: probes.reset }
}

export async function liveIds(engine, read, member_id, args = []) {
  const listener = vi.fn()
  const unsubscribe = engine.reads.watch(read, { member_id, args }, listener)
  await vi.waitFor(() => expect(listener).toHaveBeenCalled())
  unsubscribe()
  return listener.mock.lastCall[0].data.map(({ id }) => id)
}
