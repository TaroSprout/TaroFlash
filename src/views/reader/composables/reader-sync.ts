import { onBeforeUnmount, ref, toValue, watch, watchEffect } from 'vue'
import type { MaybeRefOrGetter, Ref } from 'vue'

const SETTLE_TIMEOUT_MS = 1000

export type PageAudioSyncOptions = {
  is_playing: MaybeRefOrGetter<boolean>
  active_word: MaybeRefOrGetter<number>
  at_rest: MaybeRefOrGetter<boolean>
  spreadOfWord: (word_index: number) => number
  firstWordOfSpread: (spread: number) => number | undefined
  // Moves the reading position: to the playing word while the pages follow it, and
  // to the first word of a spread the reader turns to.
  locate: (word_index: number) => void
  seekToWord: (word_index: number) => void
}

export type PageAudioSync = {
  desired_spread: Ref<number>
  onTurn: (spread: number) => void
}

export function usePageAudioSync(options: PageAudioSyncOptions): PageAudioSync {
  const { is_playing, active_word, at_rest, spreadOfWord, firstWordOfSpread, locate, seekToWord } =
    options

  const desired_spread = ref(0)
  const pending_turn = ref<number | null>(null)

  let engaged = false
  let settle_target: number | null = null
  let settle_timer: ReturnType<typeof setTimeout> | undefined

  onBeforeUnmount(() => clearTimeout(settle_timer))

  function beginSettle(spread: number) {
    settle_target = spread
    clearTimeout(settle_timer)
    settle_timer = setTimeout(() => (settle_target = null), SETTLE_TIMEOUT_MS)
  }

  function onTurn(spread: number) {
    engaged = true
    desired_spread.value = spread
    pending_turn.value = spread

    resolvePendingTurn()
  }

  function resolvePendingTurn() {
    const spread = pending_turn.value
    if (spread === null) return

    const word = firstWordOfSpread(spread)
    if (word === undefined) return

    pending_turn.value = null

    beginSettle(spread)
    locate(word)
    seekToWord(word)
  }

  function follow(word: number) {
    if (word < 0) return

    const target = spreadOfWord(word)

    if (!engaged) {
      desired_spread.value = target
      locate(word)
      return
    }

    if (!toValue(is_playing) || !toValue(at_rest)) return

    if (settle_target !== null) {
      // A manual turn already seeked audio here; hold every other spread's follow-updates until the active word actually arrives, so the page can't bounce back to where audio still is (SETTLE_TIMEOUT_MS releases the hold if it never does).
      if (target !== settle_target) return
      settle_target = null
    }

    desired_spread.value = target
    locate(word)
  }

  watch(
    () => toValue(is_playing),
    (playing) => (engaged ||= playing)
  )

  watch(() => toValue(active_word), follow, { immediate: true, flush: 'post' })

  watchEffect(resolvePendingTurn)

  return { desired_spread, onTurn }
}
