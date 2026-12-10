import type { SessionPosition } from './session-position'

export function isPouchOpen(position: SessionPosition): boolean {
  if (position.phase !== 'study' || position.stage !== 'hand') return false

  return position.overlay?.kind === 'pouch'
}
