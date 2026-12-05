import {
  ascendant,
  longHeldItem,
  newCardItem,
  reprieve,
  reshuffleItem,
  type ItemKey
} from '@shared/items'
import type { PowerupDivision, PowerupPalette } from './powerup-card/types'

export type ItemPresentation = {
  icon: string
  palette: PowerupPalette
  division: PowerupDivision
}

export const ITEM_PRESENTATIONS: Record<ItemKey, ItemPresentation> = {
  [reprieve.key]: { icon: 'stopwatch', palette: 'teal', division: 'horizon' },
  [ascendant.key]: { icon: 'flame', palette: 'pink', division: 'chevron-field' },
  [newCardItem.key]: { icon: 'card-add', palette: 'blue', division: 'cropped-disc' },
  [longHeldItem.key]: { icon: 'clock', palette: 'purple', division: 'concentric-rings' },
  [reshuffleItem.key]: { icon: 'card-flip', palette: 'green', division: 'vertical-mirror' }
}

export function presentationOf(key: ItemKey): ItemPresentation {
  return ITEM_PRESENTATIONS[key]
}
