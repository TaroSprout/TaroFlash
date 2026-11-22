import { emitSfx } from '@/sfx/bus'
import type { AudioPlayer } from './audio-player'

const SKIP_SECONDS = 10

export type PlaybackActions = {
  toggle: () => void
  skipForward: () => void
  skipBack: () => void
}

export function playbackActions(player: AudioPlayer): PlaybackActions {
  function toggle() {
    emitSfx(player.is_playing.value ? 'dialog.open' : 'ui.press')

    if (player.is_playing.value) player.pause()
    else player.play()
  }

  function skipForward() {
    emitSfx('ui.press')
    player.skip(SKIP_SECONDS)
  }

  function skipBack() {
    emitSfx('ui.press')
    player.skip(-SKIP_SECONDS)
  }

  return { toggle, skipForward, skipBack }
}
