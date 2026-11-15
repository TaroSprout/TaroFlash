import { trackedFiles } from '../files.ts'
import { excessLineViolations } from '../lines.ts'
import type { GuardCheck } from '../types.ts'

const check: GuardCheck = {
  id: 'ts-max-lines',
  description:
    'A src or scripts .ts file stays within 250 code lines, and a baselined file cannot grow',
  run: () => excessLineViolations(trackedFiles('src/**/*.ts', 'scripts/**/*.ts'), true, 'File')
}

export default check
