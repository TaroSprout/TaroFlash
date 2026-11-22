import { OVERLAY_ONLY, scanSource } from '../overlay-scan.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'no-teleport-outside-overlay',
  description: 'Teleporting is owned by src/overlay',
  why: 'src/overlay owns teleporting, so everything rendered outside its component tree goes through one layer stack.',
  fix: 'Open an overlay layer instead of teleporting; a need the layer API cannot meet extends src/overlay, never a local Teleport.',
  run: () =>
    scanSource(
      ['.vue', '.ts'],
      OVERLAY_ONLY,
      [
        /<teleport\b/i,
        /\bh\(\s*Teleport\b/,
        /import\s*\{[^}]*\bTeleport\b[^}]*\}\s*from\s*['"]vue['"]/
      ],
      'Teleporting belongs to src/overlay; open a layer instead of teleporting.'
    )
}

export default check
