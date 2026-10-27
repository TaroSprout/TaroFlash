import { Capacitor, registerPlugin } from '@capacitor/core'

export type AudioMode = 'playback' | 'ambient'

export type NowPlayingHandlers = {
  play: () => void
  pause: () => void
  seekBy: (delta_seconds: number) => void
  seekTo: (seconds: number) => void
}

export type NowPlaying = {
  title: string
  artist: string
  artwork: string
  handlers: NowPlayingHandlers
}

export type PlaybackPosition = {
  duration: number
  position: number
  rate: number
}

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } }

type AudioSessionPlugin = { setCategory: (options: { mode: AudioMode }) => Promise<void> }

const SKIP_SECONDS = 10
const ARTWORK_SIZE = '1024x1024'

const AudioSession = registerPlugin<AudioSessionPlugin>('AudioSession')

function setAudioModeWeb(_mode: AudioMode) {}

function setAudioModeApp(mode: AudioMode) {
  const session = (navigator as AudioSessionNavigator).audioSession
  if (session) {
    session.type = mode === 'playback' ? 'playback' : 'ambient'
    return
  }

  AudioSession.setCategory({ mode }).catch(() => {})
}

/**
 * Ask the OS how the page's audio behaves: 'playback' plays through the silent
 * switch and the lock screen, 'ambient' follows the switch (so the sound effects
 * stay quiet on silent). Does nothing on the web.
 */
export const setAudioMode: (mode: AudioMode) => void = Capacitor.isNativePlatform()
  ? setAudioModeApp
  : setAudioModeWeb

function setHandler(action: MediaSessionAction, handler: MediaSessionActionHandler | null) {
  try {
    navigator.mediaSession.setActionHandler(action, handler)
  } catch {
    // An action this browser doesn't know is left unset.
  }
}

/** Show the Now Playing card (lock screen, Control Centre, browser media controls) with its controls wired. */
export function setNowPlaying({ title, artist, artwork, handlers }: NowPlaying) {
  const session = navigator.mediaSession
  if (!session) return

  session.metadata = new MediaMetadata({
    title,
    artist,
    artwork: [{ src: artwork, sizes: ARTWORK_SIZE, type: 'image/png' }]
  })

  setHandler('play', () => handlers.play())
  setHandler('pause', () => handlers.pause())
  setHandler('seekbackward', (details) =>
    handlers.seekBy(-(details.seekOffset ?? SKIP_SECONDS))
  )
  setHandler('seekforward', (details) => handlers.seekBy(details.seekOffset ?? SKIP_SECONDS))
  setHandler('seekto', (details) => {
    if (details.seekTime !== undefined) handlers.seekTo(details.seekTime)
  })
  setHandler('previoustrack', null)
  setHandler('nexttrack', null)
}

/** Keep the card's scrubber and play state in step with the player. */
export function setPosition({ duration, position, rate }: PlaybackPosition) {
  const session = navigator.mediaSession
  if (!session || !Number.isFinite(duration) || duration <= 0) return

  try {
    session.setPositionState({
      duration,
      playbackRate: rate,
      position: Math.min(Math.max(position, 0), duration)
    })
  } catch {
    // A position outside the duration is rejected; the next update corrects it.
  }
}

/** Remove the Now Playing card and release its controls. */
export function clearNowPlaying() {
  const session = navigator.mediaSession
  if (!session) return

  session.metadata = null
  for (const action of [
    'play',
    'pause',
    'seekbackward',
    'seekforward',
    'seekto',
    'previoustrack',
    'nexttrack'
  ] as const) {
    setHandler(action, null)
  }
}
