import { onScopeDispose, toValue, watch } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import { useLessonCollectionQuery } from '@/api/lessons'
import { clearNowPlaying, setAudioMode, setNowPlaying, setPosition } from '@/platform/audio'
import type { NowPlayingHandlers } from '@/platform/audio'
import type { AudioPlayer } from './audio-player'

// The Now Playing card's artwork, the app icon.
const NOW_PLAYING_ARTWORK = '/app-icon.png'
// The lock-screen skip buttons' step, matching the reader's own.
const SKIP_SECONDS = 10

/**
 * Mirror a lesson's playback on the Now Playing card: the lesson's title over its
 * collection's name. The platform layer owns the media session; this only hands
 * it the state.
 */
export function useLessonNowPlaying(
  player: AudioPlayer,
  lesson: MaybeRefOrGetter<Lesson | undefined>
) {
  const { data: collection } = useLessonCollectionQuery(() => toValue(lesson)?.collection_id ?? 0)

  const handlers: NowPlayingHandlers = {
    play: () => player.play(),
    pause: () => player.pause(),
    seekBy: (delta) => player.skip(delta > 0 ? SKIP_SECONDS : -SKIP_SECONDS), // Use only the OS delta's direction and always skip SKIP_SECONDS; never pass delta through.
    seekTo: (seconds) => player.seek(seconds)
  }

  onScopeDispose(() => {
    setAudioMode('ambient')
    clearNowPlaying()
  })

  function showCard(title: string | undefined, artist: string | undefined) {
    if (!title) return

    setNowPlaying({ title, artist: artist ?? '', artwork: NOW_PLAYING_ARTWORK, handlers })
  }

  function sendPosition() {
    setPosition({
      duration: player.duration.value,
      position: player.current_time.value,
      rate: player.playback_rate.value
    })
  }

  watch(
    () => [toValue(lesson)?.title, collection.value?.title] as const,
    ([title, artist]) => showCard(title, artist),
    { immediate: true }
  )

  // Send the position only on play, pause, rate, duration and seek; never watch current_time, the OS moves the scrubber from position and rate.
  watch(
    () =>
      [
        player.is_playing.value,
        player.playback_rate.value,
        player.duration.value,
        player.seeked.value
      ] as const,
    sendPosition,
    { immediate: true }
  )

  // Ask for playback audio while playing, so it sounds through the silent switch and on the lock screen.
  watch(player.is_playing, (playing) => setAudioMode(playing ? 'playback' : 'ambient'), {
    immediate: true
  })
}
