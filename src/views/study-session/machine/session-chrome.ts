import type { SessionPosition } from './session-position'

export function isPouchOpen(position: SessionPosition): boolean {
  if (position.phase !== 'study') return false

  return position.overlay?.kind === 'pouch'
}
