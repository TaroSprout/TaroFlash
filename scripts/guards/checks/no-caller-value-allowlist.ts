import { dirname } from 'node:path'
import ts from 'typescript'
import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import { moduleOf } from '../../lint-rules/modules.js'
import type { GuardCheck, Violation } from '../types.ts'

type ScriptBlock = { file: string; ast: ts.SourceFile; firstLine: number }

type ClosedSet = {
  block: ScriptBlock
  names: string[]
  members: Set<string>
  declarations: ts.Node[]
  arrayName: string | null
  line: number
}

const SCRIPT_BLOCK = /<script\b[^>]*>([\s\S]*?)<\/script>/g

const PROPERTY_NAME_HOSTS = new Set([
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.PropertySignature,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.PropertyAccessExpression
])

function parse(file: string, text: string, firstLine: number): ScriptBlock {
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  return { file, ast, firstLine }
}

function scriptBlocks(file: string): ScriptBlock[] {
  const text = readRepoFile(file)
  if (!file.endsWith('.vue')) return [parse(file, text, 1)]
  return [...text.matchAll(SCRIPT_BLOCK)].map((block) => {
    const start = block.index + block[0].indexOf(block[1]!)
    return parse(file, block[1]!, lineOf(text, start))
  })
}

function eachNode(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node)
  ts.forEachChild(node, (child) => eachNode(child, visit))
}

function stringMembers(nodes: readonly ts.Node[]): string[] | null {
  const literals = nodes.map((node) => {
    const literal = ts.isLiteralTypeNode(node) ? node.literal : node
    return ts.isStringLiteral(literal) ? literal.text : null
  })
  if (literals.length < 2 || literals.includes(null)) return null
  return literals as string[]
}

function unionMembers(alias: ts.TypeAliasDeclaration): string[] | null {
  return ts.isUnionTypeNode(alias.type) ? stringMembers(alias.type.types) : null
}

function constArrayMembers(declaration: ts.VariableDeclaration): string[] | null {
  const init = declaration.initializer
  if (!init || !ts.isAsExpression(init) || !ts.isArrayLiteralExpression(init.expression))
    return null
  if (!ts.isTypeReferenceNode(init.type) || init.type.typeName.getText() !== 'const') return null
  return stringMembers(init.expression.elements)
}

function derivedArrayName(alias: ts.TypeAliasDeclaration): string | null {
  const type = alias.type
  if (!ts.isIndexedAccessTypeNode(type)) return null
  if (type.indexType.kind !== ts.SyntaxKind.NumberKeyword) return null
  const object = ts.isParenthesizedTypeNode(type.objectType)
    ? type.objectType.type
    : type.objectType
  return ts.isTypeQueryNode(object) ? object.exprName.getText() : null
}

function lineIn(block: ScriptBlock, node: ts.Node): number {
  const { line } = block.ast.getLineAndCharacterOfPosition(node.getStart(block.ast))
  return block.firstLine + line
}

function newSet(block: ScriptBlock, name: string, members: string[], node: ts.Node): ClosedSet {
  return {
    block,
    names: [name],
    members: new Set(members),
    declarations: [node],
    arrayName: ts.isVariableDeclaration(node) ? name : null,
    line: lineIn(block, node)
  }
}

function setsIn(block: ScriptBlock): ClosedSet[] {
  const sets: ClosedSet[] = []
  const derived: ts.TypeAliasDeclaration[] = []
  eachNode(block.ast, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const members = constArrayMembers(node)
      if (members) sets.push(newSet(block, node.name.text, members, node))
    }
    if (!ts.isTypeAliasDeclaration(node)) return
    const members = unionMembers(node)
    if (members) sets.push(newSet(block, node.name.text, members, node))
    else if (derivedArrayName(node)) derived.push(node)
  })
  for (const alias of derived) {
    const array = sets.find((set) => set.arrayName === derivedArrayName(alias))
    array?.names.push(alias.name.text)
    array?.declarations.push(alias)
  }
  return sets
}

function isWithin(node: ts.Node, ancestors: ts.Node[]): boolean {
  for (let at: ts.Node | undefined = node; at; at = at.parent) {
    if (ancestors.includes(at)) return true
  }
  return false
}

function isPropertyName(node: ts.Node): boolean {
  const parent = node.parent
  return PROPERTY_NAME_HOSTS.has(parent.kind) && (parent as ts.NamedDeclaration).name === node
}

function isArrayUse(node: ts.Node, set: ClosedSet): boolean {
  if (!ts.isIdentifier(node) || node.text !== set.arrayName) return false
  const parent = node.parent
  if (ts.isTypeQueryNode(parent) || ts.isExportSpecifier(parent) || ts.isImportSpecifier(parent))
    return false
  return !isPropertyName(node)
}

function isMemberReference(node: ts.Node, set: ClosedSet): boolean {
  if (ts.isStringLiteralLike(node)) return set.members.has(node.text)
  if (ts.isIdentifier(node) && isPropertyName(node)) return set.members.has(node.text)
  return isArrayUse(node, set)
}

function isReferenced(set: ClosedSet, blocks: ScriptBlock[]): boolean {
  let found = false
  for (const block of blocks) {
    eachNode(block.ast, (node) => {
      if (found || !isMemberReference(node, set)) return
      found = !isWithin(node, set.declarations)
    })
  }
  return found
}

function moduleKey(file: string): string {
  return moduleOf(file) ?? dirname(file)
}

function groupByModule(blocks: ScriptBlock[]): Map<string, ScriptBlock[]> {
  const modules = new Map<string, ScriptBlock[]>()
  for (const block of blocks) {
    const key = moduleKey(block.file)
    modules.set(key, [...(modules.get(key) ?? []), block])
  }
  return modules
}

function violationOf(set: ClosedSet, module: string): Violation {
  const members = [...set.members].map((member) => `'${member}'`).join(' | ')
  return {
    file: set.block.file,
    line: set.line,
    message: `${set.names.join(' / ')} (${members}) is never branched on inside ${module}; type it open and let callers own the values`
  }
}

const check: GuardCheck = {
  id: 'no-caller-value-allowlist',
  description:
    'A closed string-literal set is referenced by member somewhere in its declaring module, not just listed for callers',
  run(): Violation[] {
    const files = trackedFiles('src/**/*.ts', 'src/**/*.vue')
    const modules = groupByModule(files.flatMap(scriptBlocks))
    return [...modules].flatMap(([module, blocks]) =>
      blocks
        .flatMap(setsIn)
        .filter((set) => !isReferenced(set, blocks))
        .map((set) => violationOf(set, module))
    )
  }
}

export default check
