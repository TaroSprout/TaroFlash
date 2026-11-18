import {
  computed,
  effectScope,
  inject,
  onScopeDispose,
  provide,
  shallowRef,
  watch,
  type EffectScope,
  type InjectionKey,
  type Ref,
  type ShallowRef
} from 'vue'
import { useRouter, type RouteRecordNameGeneric, type Router } from 'vue-router'
import { resolveDock, type DockDeclaration, type ResolvedDock } from './resolve'

type ScreenName = RouteRecordNameGeneric | null | undefined

type DeclarationEntry = {
  id: number
  screen: ScreenName
  depth: number
  switched_on: number
  value: DockDeclaration | undefined
}

type Resolver = {
  router: Router
  scope: EffectScope
  resolved: ShallowRef<ResolvedDock>
}

const DEPTH_KEY: InjectionKey<number> = Symbol('dock-declaration-depth')

const EMPTY_DOCK: ResolvedDock = resolveDock([])

const LOADING_DOCK: ResolvedDock = { ...EMPTY_DOCK, back_key: true }

const entries = shallowRef<DeclarationEntry[]>([])
const loading_screen = shallowRef<ScreenName>(null)

let next_id = 0
let next_switch = 0
let resolver: Resolver | null = null

function updateEntry(entry: Omit<DeclarationEntry, 'switched_on'>) {
  const existing = entries.value.find(({ id }) => id === entry.id)
  const is_switching_on = !!entry.value && !existing?.value
  const switched_on = is_switching_on ? next_switch++ : (existing?.switched_on ?? -1)

  entries.value = [...entries.value.filter(({ id }) => id !== entry.id), { ...entry, switched_on }]
}

function removeEntry(entry_id: number) {
  entries.value = entries.value.filter(({ id }) => id !== entry_id)
}

function countedDeclarations(screen: ScreenName): DockDeclaration[] {
  return entries.value
    .filter((entry) => entry.value && entry.screen === screen)
    .sort((a, b) => b.depth - a.depth || b.switched_on - a.switched_on)
    .map((entry) => entry.value!)
}

function nextDock(screen: ScreenName): ResolvedDock {
  if (screen !== 'dashboard' && loading_screen.value === screen) return LOADING_DOCK

  const declarations = countedDeclarations(screen)

  return resolveDock(declarations)
}

function startResolver(router: Router): Resolver {
  resolver?.scope.stop()

  const scope = effectScope(true)
  const resolved = shallowRef(EMPTY_DOCK)

  scope.run(() => {
    const next = computed(() => nextDock(router.currentRoute.value.name))
    let frame = 0

    resolved.value = next.value

    watch(next, () => {
      if (frame) return

      frame = requestAnimationFrame(() => {
        frame = 0
        resolved.value = next.value
      })
    })
  })

  return { router, scope, resolved }
}

export function useDockDeclaration(declare: () => DockDeclaration | undefined): void {
  const router = useRouter()
  const screen = router.currentRoute.value.name
  const depth = inject(DEPTH_KEY, -1) + 1
  const id = next_id++

  provide(DEPTH_KEY, depth)

  watch(declare, (value) => updateEntry({ id, screen, depth, value }), { immediate: true })

  onScopeDispose(() => removeEntry(id))
}

export function useResolvedDock(): Readonly<Ref<ResolvedDock>> {
  const router = useRouter()

  const active = resolver?.router === router ? resolver : startResolver(router)
  resolver = active

  return active.resolved
}

export function markScreenLoading(screen: ScreenName) {
  loading_screen.value = screen
}

export function markScreenReady(screen: ScreenName) {
  if (loading_screen.value === screen) loading_screen.value = null
}
