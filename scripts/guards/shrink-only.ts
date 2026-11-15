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
  const grown = paths.flatMap((path) =>
    growth(path, baseCounts(ref, path), toCounts(readRepoFile(path)))
  )

  if (grown.length === 0) {
    process.stdout.write(`Allowlists only shrank against ${ref}.\n`)
    return
  }

  process.stderr.write(`Allowlists grew against ${ref}. Fix the new violations instead:\n`)
  for (const line of grown) process.stderr.write(`  ${line}\n`)
  process.exit(1)
}

main()
