import type { SfxRole } from '@/sfx/roles'
import type { SessionScreen } from './machine/session-screen'

export type SessionMove = { from: SessionScreen | null; to: SessionScreen }

export function dealsIn({ from, to }: SessionMove): boolean {
  return from?.name === 'hand' && to.name === 'studying'
}

export function cashesOut({ from, to }: SessionMove): boolean {
  return from?.name === 'payout' && to.name === 'round'
}

export function headerFades(move: SessionMove): boolean {
  const { from, to } = move

  if (dealsIn(move) || cashesOut(move)) return true
  if (from === null || from.name === to.name) return false

  return from.header.group !== null && from.header.group === to.header.group
}

export function enterSfxOf({ to }: SessionMove): SfxRole {
  return to.enter_sfx
}
