import { ascendant, reprieve, type ItemKey } from '@shared/items'
import type { Appearance } from '@/utils/finish'

export type ItemPresentation = {
  icon: string
  appearance: Appearance
}

export const ITEM_PRESENTATIONS: Record<ItemKey, ItemPresentation> = {
  [reprieve.key]: { icon: 'stopwatch', appearance: { palette: 'teal', finish: 'foil' } },
  [ascendant.key]: { icon: 'flame', appearance: { palette: 'pink', finish: 'foil' } }
}

export function presentationOf(key: ItemKey): ItemPresentation {
  return ITEM_PRESENTATIONS[key]
}
