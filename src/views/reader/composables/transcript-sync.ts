import { computed, toValue, type MaybeRefOrGetter } from 'vue'

type Timed = { start: number }

/**
 * Each item's effective start: the latest start among it and every item before
 * it. Word starts can step backwards where two transcribed chunks overlap; the
 * running maximum keeps the sequence ascending, so the binary search stays sound
 * and playback never jumps back to a word it already passed.
 */
function runningStarts(items: Timed[]): number[] {
  const starts: number[] = []
  let latest = -Infinity

  for (const item of items) {
    latest = Math.max(latest, item.start)
    starts.push(latest)
  }

  return starts
}

/**
 * Count how many items have started by time `t` (start <= t), via an upper-bound
 * binary search over ascending starts, so it stays cheap on every rAF tick even
 * for long transcripts.
 */
function countStarted(starts: number[], t: number): number {
  let lo = 0
  let hi = starts.length

  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (starts[mid] <= t) lo = mid + 1
    else hi = mid
  }

  return lo
}

/**
 * Map the audio's current time to the active timed item — a segment or a word.
 *
 * Returns the index of the latest item that has started (start <= t), so the
 * item stays highlighted through the silent gap until the next one begins —
 * smoother than going dark between them. Returns -1 before the first item starts.
 *
 * @example
 * const { active_index } = useTranscriptSync(words, current_time)
 */
export function useTranscriptSync(
  items: MaybeRefOrGetter<Timed[]>,
  current_time: MaybeRefOrGetter<number>
) {
  // Rebuilt only when the items change, not on every time tick.
  const starts = computed(() => runningStarts(toValue(items)))

  // The active item is the last one that has started; -1 when none have yet.
  const active_index = computed(() => countStarted(starts.value, toValue(current_time)) - 1)

  return { active_index }
}
