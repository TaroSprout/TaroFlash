import { vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { webStorage } from '@/stores/sync/device-storage'

const CALLS = ['keys', 'get', 'set', 'remove']

let channel

export async function clearDeviceStorage() {
  const keys = await webStorage.keys('')
  const removals = keys.map((key) => webStorage.remove(key))

  await Promise.all(removals)
}

export function otherTab() {
  channel ??= new BroadcastChannel('taroflash-device-storage')

  return channel
}

export function trackDeviceStorage() {
  const pending = new Set()
  const watch = webStorage.watch
  const unheard = []

  function track(name) {
    const call = webStorage[name]

    vi.spyOn(webStorage, name).mockImplementation((...args) => {
      const running = call(...args)
      const done = () => pending.delete(running)

      pending.add(running)
      running.then(done, done)

      return running
    })
  }

  function hear(handler) {
    return watch((key) => {
      handler(key)
      unheard.shift()?.()
    })
  }

  function otherTabWrote(key) {
    const heard = Promise.withResolvers()

    unheard.push(heard.resolve)
    otherTab().postMessage(key)

    return heard.promise
  }

  async function settled() {
    await flushPromises()

    while (unheard.length > 0 || pending.size > 0) {
      await Promise.allSettled(pending)
      await flushPromises()
    }
  }

  CALLS.forEach(track)
  vi.spyOn(webStorage, 'watch').mockImplementation(hear)

  return { otherTabWrote, settled }
}
