import type { SfxRole } from '@/sfx/roles'
import type { SessionScreen, SessionScreenName } from './session-screen'

export type SessionMove = { from: SessionScreen | null; to: SessionScreen }

const STUDY_SCREENS: readonly SessionScreenName[] = [
  'round',
  'resuming',
  'hand',
  'studying',
  'studying-edit'
]

function enteredFromStudy(from: SessionScreen | null): boolean {
  return from === null || STUDY_SCREENS.includes(from.name)
}

export function headerFades({ from, to }: SessionMove): boolean {
  if (from === null || from.name === to.name) return false

  return from.header.group !== null && from.header.group === to.header.group
}

export function payoutEntry({ from, to }: SessionMove): 'animated' | 'instant' {
  if (to.layer === 'payout') return enteredFromStudy(from) ? 'animated' : 'instant'

  return from?.layer === 'payout' ? 'instant' : 'animated'
}

export function enterSfxOf({ from, to }: SessionMove): SfxRole {
  if (to.layer === 'payout' && !enteredFromStudy(from)) return 'ui.press'

  return to.enter_sfx
}
