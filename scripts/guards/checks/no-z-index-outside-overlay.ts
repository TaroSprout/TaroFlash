import { OVERLAY_AND_FRAME, scanSource } from '../overlay-scan.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'no-z-index-outside-overlay',
  description: 'Stacking is owned by src/overlay and the frame in src/layout-context',
  run: () =>
    scanSource(
      ['.vue', '.ts', '.css'],
      OVERLAY_AND_FRAME,
      [
        /(?<=^|[\s"'`:!{(])-?z-(?:\d+|auto|\[[^\]\s]+\]|\([^)\s]+\))(?![\w-])/,
        /(?<![\w-])z-index\s*:/
      ],
      'Stacking belongs to src/overlay or the frame in src/layout-context; open a layer instead.'
    )
}

export default check
