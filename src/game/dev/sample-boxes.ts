import type { OpenableBox } from '@/game/scenes/box/box-scene'

export const SAMPLE_BOXES: readonly OpenableBox[] = [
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
