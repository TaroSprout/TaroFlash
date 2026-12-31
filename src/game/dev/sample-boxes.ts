import type { TableBox } from '@/game/scenes/table/table-scene'

export const SAMPLE_BOXES: readonly TableBox[] = [
  {
    id: 'sample-chinese',
    name: 'Chinese',
    wood: 'honey',
    groups: [{ name: 'Greetings' }, { name: 'Food' }, { name: 'Verbs' }, { name: 'Grammar' }],
    loose: true
  },
  {
    id: 'sample-biology',
    name: 'Biology',
    wood: 'brick',
    groups: [{ name: 'Cells' }, { name: 'Plants' }],
    loose: true
  },
  {
    id: 'sample-guitar',
    name: 'Guitar',
    wood: 'walnut',
    groups: [{ name: 'Chords' }, { name: 'Scales' }, { name: 'Songs' }],
    loose: false
  },
  { id: 'sample-history', name: 'History', wood: 'pale', groups: [], loose: true }
]
