import type { PayoutEntrance } from '@/components/rewards'
import type { SliceInput } from './session-effects'
import { lifecycleOf } from './session-progress'
import type { SessionPosition } from './session-position'

export type PayoutBeat = PayoutEntrance

export type PayoutInput =
  | { type: 'payout-filled'; award_count: number }
  | { type: 'payout-dealt' }
  | { type: 'payout-settled' }

export const PAYOUT_START: PayoutBeat = 'score'

const PAYOUT_INPUTS: readonly string[] = [
  'payout-filled',
  'payout-dealt',
  'payout-settled'
] satisfies readonly PayoutInput['type'][]

export function isPayoutInput<T extends { type: string }>(
  event: T
): event is Extract<T, PayoutInput> {
  return PAYOUT_INPUTS.includes(event.type)
}

export function payoutOn(beat: PayoutBeat, { session }: Pick<SliceInput, 'session'>): PayoutBeat {
  return lifecycleOf(session) === 'summary' ? beat : PAYOUT_START
}

export function payoutAfter(
  beat: PayoutBeat,
  position: SessionPosition,
  input: PayoutInput
): PayoutBeat {
  if (!isOnPayout(position)) return beat

  if (beat === 'score' && input.type === 'payout-filled') {
    return input.award_count > 0 ? 'deal' : 'settle'
  }
  if (beat === 'deal' && input.type === 'payout-dealt') return 'rest'
  if (beat === 'settle' && input.type === 'payout-settled') return 'rest'

  return beat
}

export function payoutAt(beat: PayoutBeat, position: SessionPosition): PayoutBeat {
  if (position.phase !== 'summary' || isOnPayout(position)) return beat

  return 'rest'
}

function isOnPayout(position: SessionPosition): boolean {
  return position.phase === 'summary' && position.view.kind === 'payout'
}
