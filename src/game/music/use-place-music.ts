import { onScopeDispose } from 'vue'
import type { Place } from '../place'
import { followAudio } from './follow-audio'
import type { Mood } from './moods'
import { perform } from './performance'

const MOOD_AT: Readonly<Record<Place['at'], Mood | null>> = {
  start: null,
  table: 'table',
  box: 'table',
  session: null
}

export function usePlaceMusic({ at }: Place) {
  const mood = MOOD_AT[at]

  if (!mood) return

  const stop = followAudio((context) => perform(mood, context))

  onScopeDispose(stop)
}
