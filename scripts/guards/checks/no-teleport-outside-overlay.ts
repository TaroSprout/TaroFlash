import { OVERLAY_ONLY, scanSource } from '../overlay-scan.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'no-teleport-outside-overlay',
  description: 'Teleporting is owned by src/overlay',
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
