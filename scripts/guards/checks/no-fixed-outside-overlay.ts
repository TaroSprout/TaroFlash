import { OVERLAY_AND_FRAME, scanSource } from '../overlay-scan.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'no-fixed-outside-overlay',
  description: 'Fixed positioning is owned by src/overlay and the frame in src/layout-context',
  run: () =>
    scanSource(
      ['.vue', '.ts', '.css'],
      OVERLAY_AND_FRAME,
      [/(?<=^|[\s"'`:!{(])fixed!?(?=$|[\s"'`}])/, /position\s*:\s*fixed\b/],
      'Fixed positioning belongs to src/overlay or the frame in src/layout-context; open a layer instead.'
    )
}

export default check
