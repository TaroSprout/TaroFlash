import { onScopeDispose } from 'vue'
import { sessionEvents } from '@/stores/session'

type SessionHandlers = {
  reset: () => void
  signingOut: () => Promise<void>
}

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

export function onSessionChange({ reset, signingOut }: SessionHandlers): void {
  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(signingOut)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)
}
