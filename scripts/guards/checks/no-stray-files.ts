import { trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const STRAY = /(\.(bak|orig|rej|swp)|~|\.[A-Za-z0-9]+-e)$/

const check: GuardCheck = {
  id: 'no-stray-files',
  description: 'No backup, merge-leftover, or editor swap files are tracked.',
  why: 'Backup, merge-leftover, and swap files are editor or git debris, never source.',
  fix: 'Untrack and delete the file, folding any change you still need into the real file first.',
  run(): Violation[] {
    return trackedFiles()
      .filter((file) => STRAY.test(file))
      .map((file) => ({
        file,
        line: 1,
        message: 'Stray backup or leftover file is tracked. Delete it.'
      }))
  }
}

export default check
