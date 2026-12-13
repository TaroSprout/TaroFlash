import { occasion } from './define.ts'

export function scoreLadderOccasion(session_id: string): string {
  return occasion('session', session_id, 'ladder')
}

export function roundClearedOccasion(session_id: string): string {
  return occasion('session', session_id, 'cleared')
}

export function cleanSweepOccasion(session_id: string): string {
  return occasion('session', session_id, 'clean-sweep')
}

export function lastCardOccasion(session_id: string): string {
  return occasion('session', session_id, 'last-card')
}

export function synergyOccasion(session_id: string): string {
  return occasion('session', session_id, 'synergy')
}

export function lootOccasion(session_id: string, index: number): string {
  return occasion('session', session_id, 'loot', index)
}
