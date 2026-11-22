import { OVERLAY_AND_FRAME, scanSource } from '../overlay-scan.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'no-z-index-outside-overlay',
  description: 'Stacking is owned by src/overlay and the frame in src/layout-context',
  why: 'src/overlay and the frame in src/layout-context own stacking order, so z-index never turns into a contest of local numbers.',
  fix: 'Fix the order through DOM order or by opening an overlay layer; a stacking need the layers cannot express goes into src/overlay or the frame, never a local z-index.',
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
