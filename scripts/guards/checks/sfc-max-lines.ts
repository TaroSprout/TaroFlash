import { trackedFiles } from '../files.ts'
import { excessLineViolations } from '../lines.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'sfc-max-lines',
  description:
    'A .vue file (template, script, and style together) stays within 250 non-blank lines',
  run: () => excessLineViolations(trackedFiles('src/**/*.vue'), false, 'SFC')
}

export default check
