import {
  ascendant,
  longHeldItem,
  newCardItem,
  reprieve,
  reshuffleItem,
  type ItemKey
} from '@shared/items'
import type { Appearance } from '@/utils/finish'

export type ItemPresentation = {
  icon: string
  appearance: Appearance
}

export const ITEM_PRESENTATIONS: Record<ItemKey, ItemPresentation> = {
  [reprieve.key]: { icon: 'stopwatch', appearance: { palette: 'teal', finish: 'foil' } },
  [ascendant.key]: { icon: 'flame', appearance: { palette: 'pink', finish: 'foil' } },
  [newCardItem.key]: { icon: 'card-add', appearance: { palette: 'blue', finish: 'foil' } },
  [longHeldItem.key]: { icon: 'clock', appearance: { palette: 'purple', finish: 'foil' } },
  [reshuffleItem.key]: { icon: 'card-flip', appearance: { palette: 'green', finish: 'foil' } }
}

export function presentationOf(key: ItemKey): ItemPresentation {
  return ITEM_PRESENTATIONS[key]
}
