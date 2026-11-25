export function createSessionToken() {
  let current = new AbortController()

  function signal(): AbortSignal {
    return current.signal
  }

  function renew(): void {
    current.abort()
    current = new AbortController()
  }

  return { signal, renew }
}
