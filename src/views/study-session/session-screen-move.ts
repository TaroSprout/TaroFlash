import type { SfxRole } from '@/sfx/roles'
import type { SessionScreen } from './session-screen'

export type SessionMove = { from: SessionScreen | null; to: SessionScreen }

export function headerFades({ from, to }: SessionMove): boolean {
  if (from === null || from.name === to.name) return false

  return from.header.group !== null && from.header.group === to.header.group
}

export function enterSfxOf({ to }: SessionMove): SfxRole {
  return to.enter_sfx
}
