import { execFileSync } from 'node:child_process'
import { REPO_ROOT, readRepoFile, trackedFiles } from './files.ts'

type Counts = Record<string, number>

function toCounts(text: string): Counts {
  const parsed = JSON.parse(text) as unknown
  if (Array.isArray(parsed)) return Object.fromEntries(parsed.map((file: string) => [file, 1]))
  return parsed as Counts
}

function baseCounts(ref: string, path: string): Counts {
  try {
    const text = execFileSync('git', ['show', `${ref}:${path}`], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    })
    return toCounts(text)
  } catch {
    return {}
  }
}

function renamesSince(ref: string): Map<string, string> {
  const output = execFileSync(
    'git',
    ['diff', '-M', '-z', '--name-status', '--diff-filter=R', ref],
    {
      cwd: REPO_ROOT,
      encoding: 'utf8'
    }
  )
  const fields = output.split('\0')
  const renames = new Map<string, string>()
  for (let index = 0; index + 2 < fields.length; index += 3) {
    renames.set(fields[index + 2], fields[index + 1])
  }
  return renames
}

function followRenames(base: Counts, renames: Map<string, string>): Counts {
  const followed = { ...base }
  for (const [to, from] of renames) {
    if (from in base && !(to in base)) followed[to] = base[from]
  }
  return followed
}

function growth(path: string, base: Counts, current: Counts): string[] {
  return Object.entries(current)
    .filter(([file, count]) => count > (base[file] ?? 0))
    .map(([file, count]) => `${path}: ${file} allows ${count}, base allowed ${base[file] ?? 0}`)
}

function main(): void {
  const ref = process.argv[2]
  if (!ref) {
    process.stderr.write('Usage: node scripts/guards/shrink-only.ts <base-ref>\n')
    process.exit(2)
  }

  const paths = trackedFiles('scripts/guards/baselines/**/*.json')
  const renames = renamesSince(ref)
  const grown = paths.flatMap((path) => {
    const base = followRenames(baseCounts(ref, path), renames)
    return growth(path, base, toCounts(readRepoFile(path)))
  })

  if (grown.length === 0) {
    process.stdout.write(`Allowlists only shrank against ${ref}.\n`)
    return
  }

  process.stderr.write(`Allowlists grew against ${ref}. Fix the new violations instead:\n`)
  for (const line of grown) process.stderr.write(`  ${line}\n`)
  process.exit(1)
}

main()
