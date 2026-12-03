import { DOMWrapper, createWrapperError } from '@vue/test-utils'
import { mountComponent } from './mount.js'

const testid = (id) => `[data-testid="${id}"]`

const empty = () => createWrapperError('DOMWrapper')

function wrapperOf(scope) {
  if (typeof scope === 'function') return scope() ?? empty()
  if (scope instanceof Section) return scope.root

  return scope
}

export class Section {
  static map = null
  static component = null
  static from_body = false
  static rootless = false

  constructor(scope, { block, index, from_body, rootless, root } = {}) {
    const map = this.constructor.map
    if (!map) throw new Error(`${this.constructor.name} declares no static map`)

    this.map = map
    this.block = block ?? map.block
    this.root_override = root
    this.root_testid = root ?? this.block
    this.index = index
    this.from_body = from_body ?? this.constructor.from_body
    this.rootless = rootless ?? (this.constructor.rootless || Boolean(map.rootless))
    this.scope = scope
    this.wrapper = null
    this.host = null
  }

  static mount(options) {
    if (!this.component) throw new Error(`${this.name} declares no static component to mount`)

    const wrapper = mountComponent(this.component, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

  static mount_within(Host, options) {
    if (!this.component) throw new Error(`${this.name} declares no static component to find`)

    const host = mountComponent(Host, options)
    const section = new this(host)
    section.host = host
    section.wrapper = host.findComponent(this.component)

    return section
  }

  static named(name, scope = null, options = {}) {
    return new this(scope, { ...options, block: `${this.map.block}-${name}` })
  }

  static every(scope, options = {}) {
    const probe = new this(scope, options)
    const count = probe.matches().length

    return Array.from({ length: count }, (_, index) => new this(scope, { ...options, index }))
  }

  matches() {
    const scope = this.scope_root
    if (!scope.exists()) return []

    return scope.findAll(testid(this.root_testid))
  }

  reblocked(block) {
    return this.#copy({ block, root: undefined })
  }

  rooted_at(id) {
    return this.#copy({ root: id })
  }

  #copy(overrides) {
    return new this.constructor(this.scope, {
      block: this.block,
      index: this.index,
      from_body: this.from_body,
      rootless: this.rootless,
      root: this.root_override,
      ...overrides
    })
  }

  get scope_root() {
    if (this.from_body) return new DOMWrapper(document.body)

    return wrapperOf(this.scope)
  }

  get root() {
    const scope = this.scope_root
    if (this.rootless || !scope.exists()) return scope
    if (this.index === undefined && scope.element.matches?.(testid(this.root_testid))) return scope
    if (this.index === undefined) return scope.find(testid(this.root_testid))

    return this.matches()[this.index] ?? empty()
  }

  get exists() {
    return this.root.exists()
  }

  testid(element) {
    if (!this.map.elements.includes(element)) {
      throw new Error(`${this.constructor.name}: "${element}" is not an element of ${this.block}`)
    }

    return `${this.block}__${element}`
  }

  keyed_testid(prefix, key) {
    if (!this.map.dynamic?.includes(prefix)) {
      throw new Error(
        `${this.constructor.name}: "${prefix}" is not a dynamic element of ${this.block}`
      )
    }

    return `${this.block}__${prefix}${key}`
  }

  el(element) {
    return this.find_in_root(this.testid(element))
  }

  keyed(prefix, key) {
    return this.find_in_root(this.keyed_testid(prefix, key))
  }

  outer(element) {
    const scope = this.scope_root
    if (!scope.exists()) return scope

    return scope.find(testid(this.testid(element)))
  }

  all(element) {
    const id = this.testid(element)
    const root = this.root
    if (!root.exists()) return []

    return root.findAll(testid(id))
  }

  find_in_root(id) {
    const root = this.root
    if (!root.exists()) return root

    return root.find(testid(id))
  }

  each(element, SectionClass) {
    return this.all(element).map((_, index) => new SectionClass(() => this.all(element)[index]))
  }

  child(Component, SectionClass) {
    if (SectionClass) return new SectionClass(() => this.root.findComponent(Component))

    return this.root.findComponent(Component)
  }

  children(Component, SectionClass) {
    const found = this.root.findAllComponents(Component)
    if (!SectionClass) return found

    return found.map(
      (_, index) => new SectionClass(() => this.root.findAllComponents(Component)[index])
    )
  }

  text() {
    return this.root.text()
  }

  attr(name) {
    return this.root.attributes(name)
  }

  classes(name) {
    return this.root.classes(name)
  }

  trigger(event, options) {
    return this.root.trigger(event, options)
  }

  mounted() {
    if (this.wrapper) return this.wrapper

    throw new Error(
      `${this.constructor.name} was not mounted through ${this.constructor.name}.mount()`
    )
  }

  emitted(event) {
    return this.mounted().emitted(event)
  }

  props(name) {
    return this.mounted().props(name)
  }

  setProps(props) {
    return (this.host ?? this.mounted()).setProps(props)
  }

  unmount() {
    const target = this.host ?? this.mounted()
    target.unmount()
  }
}
