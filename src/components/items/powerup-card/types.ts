export const POWERUP_DIVISIONS = [
  'horizon',
  'vertical-mirror',
  'concentric-rings',
  'cropped-disc',
  'chevron-field',
  'harlequin',
  'rainbow-arches',
  'wave'
] as const

export type PowerupDivision = (typeof POWERUP_DIVISIONS)[number]

export type PowerupPalette = Extract<
  PaletteName,
  'blue' | 'purple' | 'pink' | 'green' | 'teal' | 'orange' | 'red'
>
