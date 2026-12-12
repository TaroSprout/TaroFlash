import type { SliceInput } from './step'
import { lifecycleOf } from '@/composables/study-session'
import type { SessionPosition } from './session-position'

export type PayoutBeat = 'deal' | 'rest'

export const PAYOUT_START: PayoutBeat = 'deal'

export function payoutOn(
  beat: PayoutBeat,
  { session, event }: Pick<SliceInput, 'session' | 'event'>,
  position: SessionPosition
): PayoutBeat {
  if (lifecycleOf(session) !== 'summary') return PAYOUT_START

  return event.type === 'payout-dealt' && position.phase === 'summary' ? 'rest' : beat
}
