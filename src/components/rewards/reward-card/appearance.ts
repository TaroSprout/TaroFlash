import { closeCall, hotStreak, passClip, type RewardKey } from '@shared/rewards'
import type { Appearance } from '@/utils/finish'
import type { RewardFinish } from './finishes'

export type RewardAppearance = Appearance

const APPEARANCES: Record<RewardKey, RewardAppearance> = {
  [passClip.key]: { palette: 'teal', finish: 'plain' },
  [closeCall.key]: { palette: 'teal', finish: 'foil' },
  [hotStreak.key]: { palette: 'pink', finish: 'foil' }
}

const finishes = Object.values(APPEARANCES).map((appearance) => appearance.finish)

export const REWARD_FINISHES: readonly RewardFinish[] = [...new Set(finishes)]

export function appearanceOf(key: RewardKey): RewardAppearance {
  return APPEARANCES[key]
}
