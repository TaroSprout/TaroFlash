export type LoadOnce<Key, Value> = {
  load: (key: Key) => Promise<Value>
  loadEach: (keys: readonly Key[]) => Promise<Value>[]
  clear: () => void
}

export function createLoadOnce<Key, Value>(
  start: (key: Key) => Promise<Value>
): LoadOnce<Key, Value> {
  const pending = new Map<Key, Promise<Value>>()

  function load(key: Key): Promise<Value> {
    const existing = pending.get(key)

    if (existing) return existing

    const loading: Promise<Value> = start(key).catch((error: unknown) =>
      forget(key, loading, error)
    )

    pending.set(key, loading)

    return loading
  }

  function loadEach(keys: readonly Key[]): Promise<Value>[] {
    return keys.map(load)
  }

  function forget(key: Key, loading: Promise<Value>, error: unknown): never {
    if (pending.get(key) === loading) pending.delete(key)

    throw error
  }

  function clear(): void {
    pending.clear()
  }

  return { load, loadEach, clear }
}
