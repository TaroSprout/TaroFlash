import { BODY, LID, LID_RISE } from '@/game/components/box/size'
import type { Box } from '@/game/overlap'
import { clamp } from '@/utils/clamp'

const HALF_WIDTH = BODY.width / 2
const HALF_HEIGHT = BODY.height / 2
const LID_RIGHT = LID.x + LID.width - (BODY.x + HALF_WIDTH)
const LID_LEFT = LID.x - (BODY.x + HALF_WIDTH)

const BODY_REACH: Box = {
  left: -HALF_WIDTH,
  right: HALF_WIDTH,
  top: -HALF_HEIGHT,
  bottom: HALF_HEIGHT
}

export function boxReach(steps: number, y: number): readonly Box[] {
  const nearness = clamp(1 - Math.abs(steps), 0, 1)
  const lifted = clamp(y, 0, 1) * nearness
  const top = -(HALF_HEIGHT + LID_RISE.up * lifted)
  const lid_reach = { left: LID_LEFT, right: LID_RIGHT, top, bottom: top + LID.height }

  return [BODY_REACH, lid_reach]
}
