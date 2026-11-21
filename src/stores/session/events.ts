import { createEventHook } from '@/utils/event-hook'

export const sessionEvents = {
  signedIn: createEventHook(),
  reset: createEventHook(),
  newAccount: createEventHook()
}
