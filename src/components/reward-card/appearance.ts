import { closeCall, hotStreak, passClip, type RewardKey } from '@shared/rewards'
import type { RewardFinish } from './finishes'

export type RewardAppearance = {
  palette: PaletteName
  finish: RewardFinish
}

const APPEARANCES: Record<RewardKey, RewardAppearance> = {
  [passClip.key]: { palette: 'teal', finish: 'plain' },
  [closeCall.key]: { palette: 'teal', finish: 'foil' },
  [hotStreak.key]: { palette: 'pink', finish: 'foil' }
}

export function appearanceOf(key: RewardKey): RewardAppearance {
  return APPEARANCES[key]
}
