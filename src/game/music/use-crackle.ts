import { onScopeDispose } from 'vue'
import type { Place } from '../place'
import { playCandle } from './crackle-player'
import { followAudio } from './follow-audio'

export function useCrackle() {
  let stop: (() => void) | undefined

  onScopeDispose(putOut)

  function moveTo({ at }: Place) {
    if (at === 'start') putOut()
    else stop ??= followAudio(playCandle)
  }

  function putOut() {
    stop?.()
    stop = undefined
  }

  return { moveTo }
}
