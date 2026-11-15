import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import ts from 'typescript'
import { babelParse, parse } from 'vue/compiler-sfc'
import { REPO_ROOT, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const MODULES = ['src/overlay', 'src/layout-context', 'src/components/dock']

const SURFACE_DIR = resolve(import.meta.dirname, '../surfaces')

const PRINT_FLAGS =
  ts.TypeFormatFlags.NoTruncation |
  ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope |
  ts.TypeFormatFlags.WriteArrowStyleSignature

type BabelNode = {
  type: string
  start: number
  end: number
  [key: string]: any
}

function slugOf(module: string): string {
  return module.replace(/^src\//, '').replaceAll('/', '-')
}

function snapshotPath(module: string): string {
  return resolve(SURFACE_DIR, `${slugOf(module)}.api.txt`)
}

function snapshotFile(module: string): string {
  return relative(REPO_ROOT, snapshotPath(module))
}

function squash(text: string): string {
  return text.split(/\s+/).filter(Boolean).join(' ')
}

function scrub(text: string): string {
  return text.replaceAll(`${REPO_ROOT}/`, '').replaceAll(REPO_ROOT, '')
}

function isTsSource(file: string): boolean {
  return file.endsWith('.ts') && !file.endsWith('.d.ts')
}

function createProgram(files: string[]): ts.Program {
  const configPath = resolve(REPO_ROOT, 'tsconfig.app.json')
  const config = ts.readConfigFile(configPath, ts.sys.readFile)
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, REPO_ROOT)
  const options = { ...parsed.options, composite: false, incremental: false, noEmit: true }
  return ts.createProgram(
    files.map((file) => resolve(REPO_ROOT, file)),
    options
  )
}

function describeExport(checker: ts.TypeChecker, symbol: ts.Symbol, source: ts.SourceFile): string {
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  const name = symbol.getName()
  const declaration = target.declarations?.[0] ?? symbol.declarations?.[0]
  const flags = target.flags

  if (declaration && flags & (ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Interface)) {
    const text =
      ts.isTypeAliasDeclaration(declaration) || ts.isInterfaceDeclaration(declaration)
        ? declaration.getText()
        : `type ${name}`
    return scrub(`type ${name} :: ${squash(text)}`)
  }

  if (declaration && flags & (ts.SymbolFlags.Enum | ts.SymbolFlags.Class)) {
    const kind = flags & ts.SymbolFlags.Enum ? 'enum' : 'class'
    const members = [...(target.members?.values() ?? []), ...(target.exports?.values() ?? [])]
      .map((member) => member.getName())
      .sort()
    return `${kind} ${name} { ${members.join(', ')} }`
  }

  const type = checker.getTypeOfSymbolAtLocation(target, declaration ?? source)
  return scrub(`${name}: ${checker.typeToString(type, undefined, PRINT_FLAGS)}`)
}

function tsSurface(files: string[], program: ts.Program): string[] {
  const checker = program.getTypeChecker()
  const lines: string[] = []

  for (const file of files) {
    const source = program.getSourceFile(resolve(REPO_ROOT, file))
    const moduleSymbol = source && checker.getSymbolAtLocation(source)
    if (!source || !moduleSymbol) continue
    const entries = checker
      .getExportsOfModule(moduleSymbol)
      .map((symbol) => describeExport(checker, symbol, source))
      .sort()
    for (const entry of entries) lines.push(`${file} :: ${entry}`)
  }

  return lines
}

function slice(text: string, node: BabelNode): string {
  return squash(text.slice(node.start, node.end))
}

function membersOf(node: BabelNode, text: string): string[] {
  const body: BabelNode[] =
    node.type === 'TSInterfaceDeclaration'
      ? node.body.body
      : node.type === 'TSTypeLiteral'
        ? node.members
        : []
  const lines: string[] = []
  for (const member of body) {
    if (member.type === 'TSPropertySignature') {
      const key = text.slice(member.key.start, member.key.end)
      const optional = member.optional ? '?' : ''
      const annotation = member.typeAnnotation
        ? slice(text, member.typeAnnotation.typeAnnotation)
        : 'unknown'
      lines.push(`${key}${optional}: ${annotation}`)
    } else {
      lines.push(slice(text, member))
    }
  }
  return lines
}

function resolveTypeNode(root: BabelNode, text: string, node: BabelNode): string[] {
  if (node.type === 'TSTypeLiteral') return membersOf(node, text)
  if (node.type !== 'TSTypeReference') return [`<${slice(text, node)}>`]
  const name = text.slice(node.typeName.start, node.typeName.end)
  for (const statement of root.body as BabelNode[]) {
    const decl = statement.declaration ?? statement
    if (decl.type === 'TSInterfaceDeclaration' && decl.id.name === name) {
      return membersOf(decl, text)
    }
    if (decl.type === 'TSTypeAliasDeclaration' && decl.id.name === name) {
      return resolveTypeNode(root, text, decl.typeAnnotation)
    }
  }
  return [`<${name}>`]
}

function macroCalls(root: BabelNode, name: string): BabelNode[] {
  const found: BabelNode[] = []
  const visit = (node: any): void => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'Identifier' &&
      node.callee.name === name
    ) {
      found.push(node)
    }
    for (const key of Object.keys(node)) {
      if (key !== 'loc') visit(node[key])
    }
  }
  visit(root)
  return found
}

function typedMacroLines(
  ast: BabelNode,
  content: string,
  call: BabelNode,
  file: string,
  label: string
): string[] {
  const typeArg = call.typeParameters?.params?.[0] as BabelNode | undefined
  if (typeArg) {
    return resolveTypeNode(ast, content, typeArg).map((entry) => `${file} :: ${label} ${entry}`)
  }
  if (call.arguments[0]) return [`${file} :: ${label}s ${slice(content, call.arguments[0])}`]
  return []
}

function vueSurface(file: string): string[] {
  const { descriptor } = parse(readRepoFile(file), { filename: file })
  const script = descriptor.scriptSetup ?? descriptor.script
  const lines: string[] = []
  if (!script) return lines

  const content = script.content
  const ast = babelParse(content, { sourceType: 'module', plugins: ['typescript'] })
    .program as unknown as BabelNode

  for (const call of macroCalls(ast, 'defineProps')) {
    lines.push(...typedMacroLines(ast, content, call, file, 'prop'))
  }

  for (const call of macroCalls(ast, 'defineEmits')) {
    lines.push(...typedMacroLines(ast, content, call, file, 'emit'))
  }

  for (const call of macroCalls(ast, 'defineSlots')) {
    lines.push(...typedMacroLines(ast, content, call, file, 'slot'))
  }

  for (const call of macroCalls(ast, 'defineExpose')) {
    const arg = call.arguments[0] as BabelNode | undefined
    if (arg?.type === 'ObjectExpression') {
      const keys = (arg.properties as BabelNode[]).map((property) =>
        property.key
          ? content.slice(property.key.start, property.key.end)
          : slice(content, property)
      )
      lines.push(`${file} :: expose ${keys.sort().join(', ')}`)
    } else if (arg) {
      lines.push(`${file} :: expose ${slice(content, arg)}`)
    }
  }

  return lines
}

function buildSurface(module: string, program: ts.Program): string {
  const files = trackedFiles(module).sort()
  const tsFiles = files.filter(isTsSource)
  const vueFiles = files.filter((file) => file.endsWith('.vue'))
  const lines = [...tsSurface(tsFiles, program), ...vueFiles.flatMap(vueSurface)]
  return `${lines.join('\n')}\n`
}

function build(): Map<string, string> {
  const tsFiles = MODULES.flatMap((module) => trackedFiles(module).filter(isTsSource))
  const program = createProgram(tsFiles)
  return new Map(MODULES.map((module) => [module, buildSurface(module, program)]))
}

function readSnapshot(module: string): string {
  try {
    return readFileSync(snapshotPath(module), 'utf8')
  } catch {
    return ''
  }
}

const check: GuardCheck = {
  id: 'public-surface-snapshot',
  description: 'Public surface of core modules matches its committed snapshot',
  run(): Violation[] {
    const violations: Violation[] = []
    for (const [module, generated] of build()) {
      const expected = readSnapshot(module)
      if (expected === generated) continue
      const before = expected.split('\n')
      const after = generated.split('\n')
      let index = 0
      while (index < before.length && index < after.length && before[index] === after[index]) {
        index++
      }
      violations.push({
        file: snapshotFile(module),
        line: index + 1,
        message: `${module} public surface changed (${before[index] ?? '<end>'} -> ${after[index] ?? '<end>'}). If intended, run node scripts/guards/run.ts public-surface-snapshot --update-baseline and commit the snapshot.`
      })
    }
    return violations
  },
  update(): string[] {
    const written: string[] = []
    for (const [module, generated] of build()) {
      mkdirSync(dirname(snapshotPath(module)), { recursive: true })
      writeFileSync(snapshotPath(module), generated)
      written.push(`${snapshotFile(module)} (${generated.split('\n').length - 1} lines)`)
    }
    return written
  }
}

export default check
