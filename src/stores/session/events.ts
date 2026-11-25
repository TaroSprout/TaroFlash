import { createEventHook } from '@/utils/event-hook'

export const sessionEvents = {
  signedIn: createEventHook(),
  signingOut: createEventHook(),
  reset: createEventHook(),
  newAccount: createEventHook()
}
