import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const REPO_ROOT = resolve(import.meta.dirname, '../..')

export function trackedFiles(...pathspecs: string[]): string[] {
  const output = execFileSync('git', ['--glob-pathspecs', 'ls-files', '-z', '--', ...pathspecs], {
    cwd: REPO_ROOT,
    encoding: 'utf8'
  })
  return output.split('\0').filter(Boolean)
}

export function readRepoFile(file: string): string {
  return readFileSync(resolve(REPO_ROOT, file), 'utf8')
}

export function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length
}
