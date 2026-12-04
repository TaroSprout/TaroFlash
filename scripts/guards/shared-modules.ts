import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { REPO_ROOT } from './files.ts'

const ALIAS = '@shared/'

let aliasRegistered = false

function sharedUrl(specifier: string): string {
  const path = specifier.slice(ALIAS.length)
  const file = path.endsWith('.ts') ? path : `${path}/index.ts`
  return pathToFileURL(resolve(REPO_ROOT, 'shared', file)).href
}

function registerAlias(): void {
  if (aliasRegistered) return
  aliasRegistered = true
  registerHooks({
    resolve: (specifier, context, nextResolve) =>
      nextResolve(specifier.startsWith(ALIAS) ? sharedUrl(specifier) : specifier, context)
  })
}

export async function importShared<Module>(module: string): Promise<Module> {
  registerAlias()
  return import(sharedUrl(`${ALIAS}${module}`))
}
