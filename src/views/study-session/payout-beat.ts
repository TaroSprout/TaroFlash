import type { PayoutEntrance } from '@/components/rewards'
import type { SliceInput } from './session-effects'
import { lifecycleOf } from './session-progress'
import type { SessionPosition } from './session-position'
import type { PayoutInput } from './session-types'

export type PayoutBeat = PayoutEntrance

export const PAYOUT_START: PayoutBeat = 'deal'

const PAYOUT_INPUTS: readonly string[] = ['payout-dealt'] satisfies readonly PayoutInput['type'][]

export function isPayoutInput<T extends { type: string }>(
  event: T
): event is Extract<T, PayoutInput> {
  return PAYOUT_INPUTS.includes(event.type)
}

export function payoutOn(beat: PayoutBeat, { session }: Pick<SliceInput, 'session'>): PayoutBeat {
  return lifecycleOf(session) === 'summary' ? beat : PAYOUT_START
}

export function payoutAfter(beat: PayoutBeat, position: SessionPosition): PayoutBeat {
  return position.phase === 'summary' && beat === 'deal' ? 'rest' : beat
}
