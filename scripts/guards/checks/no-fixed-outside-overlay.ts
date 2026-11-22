import { OVERLAY_AND_FRAME, scanSource } from '../overlay-scan.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'no-fixed-outside-overlay',
  description: 'Fixed positioning is owned by src/overlay and the frame in src/layout-context',
  why: 'src/overlay and the frame in src/layout-context own fixed positioning, so every viewport-pinned surface is placed and stacked through one mechanism.',
  fix: 'Open the surface as an overlay layer, or let the frame position it; a need the layer API cannot meet extends src/overlay, never a local fixed element.',
  run: () =>
    scanSource(
      ['.vue', '.ts', '.css'],
      OVERLAY_AND_FRAME,
      [/(?<=^|[\s"'`:!{(])fixed!?(?=$|[\s"'`}])/, /position\s*:\s*fixed\b/],
      'Fixed positioning belongs to src/overlay or the frame in src/layout-context; open a layer instead.'
    )
}

export default check
