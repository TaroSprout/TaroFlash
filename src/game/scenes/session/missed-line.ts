import { TARGET_SLOT, thoughtsWith, type Thought } from '@/game/components/dealer-bubble/line'
import type { AnimalKey } from '@/game/session/run'
import { t } from '@/i18n'
import { formatCount } from '@/utils/number'

export type MissedRound = { animal: AnimalKey; target: number; score: number }

export function missedThoughts({ animal, target, score }: MissedRound): Thought[] {
  const name = t(`animal-card.${animal}.name`)
  const whole_score = Math.floor(score)
  const got = formatCount(whole_score)
  const line = t('session-ending.missed.dealer-line', {
    animal: name,
    target: TARGET_SLOT,
    score: got
  })
  const asked = formatCount(target)

  return thoughtsWith(line, asked)
}
