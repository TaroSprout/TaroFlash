import BoxesIcon from '@/game/components/boxes-icon/index.vue'
import type { StageObject, TableSpace } from '@/game/stage'
import { boxesIconPlacement } from './opened-spots'

export function backOrnament(space: TableSpace, onTap: () => void): StageObject {
  return {
    id: 'boxes-icon',
    component: BoxesIcon,
    placement: { ...boxesIconPlacement(space), depth: 0 },
    onTap
  }
}
