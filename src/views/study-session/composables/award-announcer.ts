import { computed, shallowRef } from 'vue'
import { announcementOf, type AwardAnnouncement } from '../award-announcement'
import type { AwardEffect } from '../session-rewards'

type AwardAnnouncerOptions = {
  isLive: () => boolean
}

export function useAwardAnnouncer({ isLive }: AwardAnnouncerOptions) {
  const queue = shallowRef<readonly AwardAnnouncement[]>([])
  let waiters: (() => void)[] = []

  const current = computed(() => queue.value[0] ?? null)

  function enqueue(effect: AwardEffect): void {
    if (!isLive()) return

    const announcement = announcementOf(effect)

    if (!announcement) return

    queue.value = [...queue.value, announcement]
  }

  function settle(): void {
    queue.value = queue.value.slice(1)

    if (queue.value.length === 0) release()
  }

  function drained(): Promise<void> {
    if (queue.value.length === 0) return Promise.resolve()

    return new Promise((resolve) => waiters.push(resolve))
  }

  function release(): void {
    const released = waiters

    waiters = []
    released.forEach((resolve) => resolve())
  }

  return { current, enqueue, settle, drained }
}
