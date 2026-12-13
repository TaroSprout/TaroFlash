import {
  cleanSweep,
  lastCard,
  roundCleared,
  scoreLadder,
  synergy,
  type RewardKey
} from '@shared/rewards'
import type { Appearance } from '@/utils/finish'
import type { RewardFinish } from './finishes'

export type RewardAppearance = Appearance

const APPEARANCES: Record<RewardKey, RewardAppearance> = {
  [scoreLadder.key]: { palette: 'teal', finish: 'plain' },
  [roundCleared.key]: { palette: 'green', finish: 'plain' },
  [cleanSweep.key]: { palette: 'green', finish: 'plain' },
  [lastCard.key]: { palette: 'green', finish: 'plain' },
  [synergy.key]: { palette: 'green', finish: 'plain' }
}

const finishes = Object.values(APPEARANCES).map((appearance) => appearance.finish)

export const REWARD_FINISHES: readonly RewardFinish[] = [...new Set(finishes)]

export function appearanceOf(key: RewardKey): RewardAppearance {
  return APPEARANCES[key]
}
