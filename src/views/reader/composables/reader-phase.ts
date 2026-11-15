import { computed, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter } from 'vue'

/**
 * Where the reader is in showing the reading spread:
 * - `loading`: the lesson, its resume point, or the reading spread's layout is not in
 *   yet, and nothing covers the pages — the skeleton shows.
 * - `settling`: a resize's snapshot covers the reader while the new size commits and
 *   the reading spread lays out at it.
 * - `ready`: the reading spread is laid out and on screen, the strip still.
 * - `turning`: as `ready`, with the strip moving between spreads.
 */
export type ReaderPhase = 'loading' | 'settling' | 'ready' | 'turning'

/**
 * Where a resize stands: no snapshot up; the snapshot up while the size is still
 * changing; or the new size committed and rendered, the snapshot waiting on its layout.
 */
export type ResizeStage = 'idle' | 'resizing' | 'committed'

export type ReaderPhaseOptions = {
  // The lesson is in and its resume point applied.
  loaded: MaybeRefOrGetter<boolean>
  // The reading spread is laid out at the current layout and won't reflow.
  laid_out: MaybeRefOrGetter<boolean>
  resize: MaybeRefOrGetter<ResizeStage>
  // The strip is between spreads: a swipe or a slide.
  moving: MaybeRefOrGetter<boolean>
}

/** The reader's one phase, derived from its load, layout, resize and strip. */
export function useReaderPhase(options: ReaderPhaseOptions): ComputedRef<ReaderPhase> {
  const { loaded, laid_out, resize, moving } = options

  return computed(() => {
    const stage = toValue(resize)
    const spread_laid_out = toValue(laid_out)

    // A committed resize settles once its layout is ready; the snapshot reveals then.
    if (stage === 'resizing' || (stage === 'committed' && !spread_laid_out)) return 'settling'
    if (!toValue(loaded) || !spread_laid_out) return 'loading'

    return toValue(moving) ? 'turning' : 'ready'
  })
}
