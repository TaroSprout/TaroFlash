import {
  hotHandItem,
  steadyHandItem,
  beginnersLuckItem,
  redemptionItem,
  drawAgainItem,
  gritItem,
  longShotItem,
  consolationItem,
  type ItemKey
} from '@shared/items'
import type { PowerupDivision, PowerupPalette } from './powerup-card/types'

export type ItemPresentation = {
  icon: string
  palette: PowerupPalette
  division: PowerupDivision
}

export const ITEM_PRESENTATIONS: Record<ItemKey, ItemPresentation> = {
  [redemptionItem.key]: { icon: 'stopwatch', palette: 'teal', division: 'horizon' },
  [hotHandItem.key]: { icon: 'flame', palette: 'pink', division: 'chevron-field' },
  [beginnersLuckItem.key]: { icon: 'card-add', palette: 'blue', division: 'cropped-disc' },
  [steadyHandItem.key]: { icon: 'clock', palette: 'purple', division: 'concentric-rings' },
  [drawAgainItem.key]: { icon: 'card-flip', palette: 'green', division: 'vertical-mirror' },
  [gritItem.key]: { icon: 'hammer', palette: 'orange', division: 'harlequin' },
  [longShotItem.key]: { icon: 'shooting-star', palette: 'red', division: 'rainbow-arches' },
  [consolationItem.key]: { icon: 'symbol-hearts', palette: 'purple', division: 'wave' }
}

export function presentationOf(key: ItemKey): ItemPresentation {
  return ITEM_PRESENTATIONS[key]
}
