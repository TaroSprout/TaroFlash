import { onScopeDispose } from 'vue'
import type { Place } from '../place'
import { followAudio } from './follow-audio'
import { perform } from './performance'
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

  const stop = followAudio((context) => perform(scene, context))

  onScopeDispose(stop)
}
