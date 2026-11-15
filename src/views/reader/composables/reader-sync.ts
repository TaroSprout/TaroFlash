import { onBeforeUnmount, toValue, watch } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import type { ReaderPhase } from './reader-phase'

const SETTLE_TIMEOUT_MS = 1000

export type PageAudioSyncOptions = {
  is_playing: MaybeRefOrGetter<boolean>
  active_word: MaybeRefOrGetter<number>
  // While turning, a playing word doesn't pull the pages out from under the reader.
  phase: MaybeRefOrGetter<ReaderPhase>
  // The first word of the spread holding a word, undefined when no laid-out page holds it.
  spreadKeyOf: (word_index: number) => number | undefined
  // Moves the reading position: to the playing word while the pages follow it, and
  // to the first word of a spread the reader turns to.
  locate: (word_index: number) => void
  seekToWord: (word_index: number) => void
}

export type PageAudioSync = {
  // A reader turned to the spread whose first word is `key`.
  onTurn: (key: number) => void
}

export function usePageAudioSync(options: PageAudioSyncOptions): PageAudioSync {
  const { is_playing, active_word, phase, spreadKeyOf, locate, seekToWord } = options

  // Audio-follow policy, not layout readiness: until the reader plays or turns, the
  // pages follow every word (a resume); after, only while playing and not turning.
  let engaged = false
  let settle_key: number | null = null
  let settle_timer: ReturnType<typeof setTimeout> | undefined

  onBeforeUnmount(() => clearTimeout(settle_timer))

  function beginSettle(key: number) {
    settle_key = key
    clearTimeout(settle_timer)
    settle_timer = setTimeout(() => (settle_key = null), SETTLE_TIMEOUT_MS)
  }

  function onTurn(key: number) {
    engaged = true
    beginSettle(key)
    locate(key)
    seekToWord(key)
  }

  // A manual turn already seeked audio to its spread; hold every other spread's word until the playing word actually arrives, so the page can't bounce back to where audio still is (SETTLE_TIMEOUT_MS releases the hold if it never does).
  function settled(word: number): boolean {
    if (settle_key === null) return true

    const spread = spreadKeyOf(word)

    if (spread === undefined || spread !== (spreadKeyOf(settle_key) ?? settle_key)) return false

    settle_key = null
    return true
  }

  function follow(word: number) {
    if (word < 0) return

    const turning = toValue(phase) === 'turning'

    if (engaged && (!toValue(is_playing) || turning || !settled(word))) return

    locate(word)
  }

  watch(
    () => toValue(is_playing),
    (playing) => (engaged ||= playing)
  )

  watch(() => toValue(active_word), follow, { immediate: true, flush: 'post' })

  return { onTurn }
}
