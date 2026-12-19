import { defineWrite } from '@/sync'

export function passThroughWrite(name, format, apply) {
  return defineWrite({ name, format, build: (ctx, input) => input, apply })
}
