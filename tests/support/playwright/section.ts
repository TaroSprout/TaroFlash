import type { Locator, Page } from '@playwright/test'

export type SelectorMap = {
  block: string
  elements: readonly string[]
  dynamic?: readonly string[]
  rootless?: boolean
}

export type Scope = Page | Locator | PwSection

type SectionOptions = { block?: string; index?: number }

type SectionClass<T extends PwSection> = new (scope: Scope, options?: SectionOptions) => T

function isPage(scope: Page | Locator): scope is Page {
  return 'goto' in scope
}

export class PwSection {
  static map: SelectorMap

  readonly map: SelectorMap
  readonly block: string
  readonly index: number | undefined
  readonly scope: Scope

  constructor(scope: Scope, { block, index }: SectionOptions = {}) {
    const map = (this.constructor as typeof PwSection).map
    if (!map) throw new Error(`${this.constructor.name} declares no static map`)

    this.map = map
    this.block = block ?? map.block
    this.index = index
    this.scope = scope
  }

  get scope_root(): Locator {
    if (this.scope instanceof PwSection) return this.scope.root
    if (isPage(this.scope)) return this.scope.locator('body')

    return this.scope
  }

  get root(): Locator {
    const scope = this.scope_root
    if (this.map.rootless) return scope

    const matches = scope.getByTestId(this.block)
    if (this.index === undefined) return matches

    return matches.nth(this.index)
  }

  testid(element: string): string {
    if (!this.map.elements.includes(element)) {
      throw new Error(`${this.constructor.name}: "${element}" is not an element of ${this.block}`)
    }

    return `${this.block}__${element}`
  }

  keyed_testid(prefix: string, key: string): string {
    if (!this.map.dynamic?.includes(prefix)) {
      throw new Error(
        `${this.constructor.name}: "${prefix}" is not a dynamic element of ${this.block}`
      )
    }

    return `${this.block}__${prefix}${key}`
  }

  el(element: string): Locator {
    return this.root.getByTestId(this.testid(element))
  }

  keyed(prefix: string, key: string): Locator {
    return this.root.getByTestId(this.keyed_testid(prefix, key))
  }

  async each<T extends PwSection>(element: string, Child: SectionClass<T>): Promise<T[]> {
    const matches = this.el(element)
    const count = await matches.count()

    return Array.from({ length: count }, (_, index) => new Child(matches.nth(index)))
  }
}
