import { createEventHook } from '@/utils/event-hook'

const SIGNING_OUT_WAIT_MS = 2_000

export const sessionEvents = {
  signedIn: createEventHook(),
  signingOut: createEventHook(),
  reset: createEventHook(),
  newAccount: createEventHook()
}

export function announceSigningOut(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const listeners = sessionEvents.signingOut.emit()
  const cap = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, SIGNING_OUT_WAIT_MS)
  })

  return Promise.race([listeners, cap]).finally(() => clearTimeout(timer))
}
