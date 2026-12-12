import type { SfxRole } from '@/sfx/roles'
import type { SessionScreen } from './machine/session-screen'

export type SessionMove = { from: SessionScreen | null; to: SessionScreen }

type ScreenName = SessionScreen['name']

export function dealsIn(move: SessionMove): boolean {
  return movesBetween(move, 'hand', 'studying')
}

export function cashesOut(move: SessionMove): boolean {
  return movesBetween(move, 'payout', 'round')
}

function movesBetween({ from, to }: SessionMove, leaving: ScreenName, arriving: ScreenName) {
  return from?.name === leaving && to.name === arriving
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
