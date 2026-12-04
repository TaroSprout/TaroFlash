export type DeviceStorage = {
  keys: (prefix: string) => Promise<string[]>
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string) => Promise<void>
  remove: (key: string) => Promise<void>
  watch: (handler: (key: string | null) => void) => () => void
}

async function keys(prefix: string): Promise<string[]> {
  const found: string[] = []

  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)

    if (key?.startsWith(prefix)) found.push(key)
  }

  return found
}

async function get(key: string): Promise<string | null> {
  return localStorage.getItem(key)
}

async function set(key: string, value: string): Promise<void> {
  localStorage.setItem(key, value)
}

async function remove(key: string): Promise<void> {
  localStorage.removeItem(key)
}

function watch(handler: (key: string | null) => void): () => void {
  function onStorage({ key }: StorageEvent): void {
    handler(key)
  }

  window.addEventListener('storage', onStorage)

  return () => window.removeEventListener('storage', onStorage)
}

export const webStorage: DeviceStorage = { keys, get, set, remove, watch }
