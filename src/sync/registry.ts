import type { ReplayableWrite } from './write'

export type WriteLookup =
  | { status: 'found'; write: ReplayableWrite }
  | { status: 'newer_format'; known: number }
  | { status: 'unknown_name' }

export function createWriteRegistry() {
  const named = new Map<string, ReplayableWrite>()

  function register(writes: readonly ReplayableWrite[]) {
    for (const write of writes) {
      if (named.has(write.name)) throw new Error(`write ${write.name} is registered twice`)
      named.set(write.name, write)
    }
  }

  function find(name: string, format: number): WriteLookup {
    const write = named.get(name)

    if (!write) return { status: 'unknown_name' }

    if (format > write.format) return { status: 'newer_format', known: write.format }

    return { status: 'found', write }
  }

  return { register, find }
}

export type WriteRegistry = ReturnType<typeof createWriteRegistry>
