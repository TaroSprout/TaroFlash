import { computed, effectScope, onScopeDispose, shallowRef, type EffectScope, type Ref } from 'vue'
import type { CountKind } from './components/count/icons'
import type { Thought } from './components/dealer-bubble/line'
import type { ActionSet } from './input'
import { useCrackle } from './music/use-crackle'
import { usePlaceMusic } from './music/use-place-music'
import type { Place } from './place'
import type { Arrangement, Row, Spot } from './stage'

export type SceneAction = { label: string; spot: Spot; onPress: () => void }

export type SceneLine = { thoughts: readonly Thought[]; over: number; cards_right?: number }

export type SceneCounts = Readonly<Record<CountKind, number>>

export type Scene = {
  arrangement: Readonly<Ref<Arrangement>>
  place?: Readonly<Ref<Place>>
  row?: Readonly<Ref<Row | null>>
  action?: Readonly<Ref<SceneAction | null>>
  line?: Readonly<Ref<SceneLine | null>>
  counts?: Readonly<Ref<SceneCounts | null>>
  action_set?: Readonly<Ref<ActionSet | null>>
  onDrawn?: () => void
}

export type GoTo = (place: Place) => void

export type OpenScene = (place: Place, goTo: GoTo) => Scene | null

type OpenPlace = { place: Place; scene: Scene | null; scope: EffectScope }

const EMPTY_TABLE: Arrangement = []

export function useGame(first: Place, openScene: OpenScene) {
  const crackle = useCrackle()
  const opened = open(first)
  const current = shallowRef<OpenPlace>(opened)
  let is_drawn = false

  const place = computed(() => current.value.scene?.place?.value ?? current.value.place)
  const arrangement = computed(() => current.value.scene?.arrangement.value ?? EMPTY_TABLE)
  const row = computed(() => current.value.scene?.row?.value ?? null)
  const action = computed(() => current.value.scene?.action?.value ?? null)
  const line = computed(() => current.value.scene?.line?.value ?? null)
  const counts = computed(() => current.value.scene?.counts?.value ?? null)
  const action_set = computed(() => current.value.scene?.action_set?.value ?? null)

  onScopeDispose(() => current.value.scope.stop())

  function open(place: Place): OpenPlace {
    const scope = effectScope(true)
    const scene = scope.run(() => openScene(place, goTo)) ?? null
    scope.run(() => usePlaceMusic(place))
    crackle.moveTo(place)

    return { place, scene, scope }
  }

  function goTo(place: Place) {
    current.value.scope.stop()
    is_drawn = false
    current.value = open(place)
  }

  function markDrawn() {
    if (is_drawn) return

    is_drawn = true
    current.value.scene?.onDrawn?.()
  }

  return { place, arrangement, row, action, line, counts, action_set, goTo, markDrawn }
}
