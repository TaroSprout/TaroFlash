import { trackedFiles } from '../files.ts'
import { excessLineViolations } from '../lines.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'sfc-max-lines',
  description:
    'A .vue file (template, script, and style together) stays within 250 non-blank lines',
  why: 'A .vue file over 250 non-blank lines is doing several jobs, and the cap exists to make you find the seam between them.',
  fix: 'Split by responsibility: name the jobs the file does and extract a self-contained one into a subcomponent or composable. Never shave lines, merge props, or move types and helpers out only to fit the count.',
  run: () => excessLineViolations(trackedFiles('src/**/*.vue'), false, 'SFC')
}

export default check
