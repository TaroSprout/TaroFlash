import { trackedFiles } from '../files.ts'
import { excessLineViolations } from '../lines.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'ts-max-lines',
  description:
    'A src or scripts .ts file stays within 250 code lines, and a baselined file cannot grow',
  why: 'A .ts file over 250 code lines holds several responsibilities, and the cap exists to make you find the seam between them.',
  fix: 'Split by responsibility: extract a self-contained group of functions into its own module or composable with its own name and job. Never shave lines, join statements, merge params, or move types and helpers out only to fit the count.',
  run: () => excessLineViolations(trackedFiles('src/**/*.ts', 'scripts/**/*.ts'), true, 'File')
}

export default check
