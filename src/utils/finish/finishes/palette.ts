import { tokenRange } from './spec'

export const PALETTE = {
  base: '--finish-base',
  spark: '--finish-spark',
  highlight: '--finish-highlight',
  sheen: tokenRange('--finish-sheen', 4),
  iris: tokenRange('--finish-iris', 5),
  wash: tokenRange('--finish-wash', 6)
} as const
