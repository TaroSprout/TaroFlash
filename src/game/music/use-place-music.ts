import { onScopeDispose } from 'vue'
import engine from '@/sfx/engine'
import type { Place } from '../place'
import { perform, type Performance } from './performance'
import type { MusicScene } from './scenes'

const SCENE_AT: Readonly<Record<Place['at'], MusicScene | null>> = {
  start: null,
  table: 'table',
  box: 'table',
  session: null
}

export function usePlaceMusic({ at }: Place) {
  const scene = SCENE_AT[at]

  if (!scene) return

  let performance: Performance | undefined

  const offUnlock = engine.onUnlock(() => {
    const context = engine.context()

    if (!context || context === performance?.context) return

    performance?.stop()
    performance = perform(scene, context)
  })

  onScopeDispose(() => {
    offUnlock()
    performance?.stop()
  })
}
