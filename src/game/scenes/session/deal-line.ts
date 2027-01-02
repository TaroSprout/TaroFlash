import { TARGET_SLOT, thoughtsWith } from '@/game/components/dealer-bubble/line'
import type { AnimalKey } from '@/game/session/run'
import type { SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import { formatCount } from '@/utils/number'

export function dealLine(animal: AnimalKey, target: number, over: number): SceneLine {
  const line = t(`session-deal.${animal}.dealer-line`, { target: TARGET_SLOT })
  const asked = formatCount(target)

  return { thoughts: thoughtsWith(line, asked), over }
}
