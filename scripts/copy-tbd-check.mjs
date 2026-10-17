#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCANNED = [
  /^src\/.*\.(ts|js|vue|json)$/,
  /^tests\/.*\.(ts|js|vue)$/,
  /^scripts\/.*\.(ts|js|mjs)$/,
  /^supabase\/.*\.(sql|ts)$/
]

const EXEMPT = [
  /^supabase\/migrations\//,
  /^tests\/unit\/scripts\//,
  /^scripts\/copy-tbd-check\.mjs$/
]

const MARKER = 'COPY-TBD'

export function findCopyTbd(root, files) {
  return files
    .filter((path) => SCANNED.some((re) => re.test(path)) && !EXEMPT.some((re) => re.test(path)))
    .flatMap((path) =>
      readFileSync(join(root, path), 'utf8')
        .split('\n')
        .flatMap((line, index) =>
          line.includes(MARKER)
            ? [
                `${path}:${index + 1} — COPY-TBD stands in for wording nobody signed off; get the string from the user`
              ]
            : []
        )
    )
}

function trackedFiles(root) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd()
  const errors = findCopyTbd(root, trackedFiles(root))
  for (const error of errors) console.error(error)
  if (errors.length) process.exit(1)
  console.log('copy-tbd-check: no unsigned-off copy')
}
