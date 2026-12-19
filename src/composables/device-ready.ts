import type { Plugin } from 'vue'
import type { Changes } from '@/sync'
import { useDeviceDatabase } from './device-database'

export type DeviceEngine = (changes: Changes) => () => void

export function startWhenDeviceReady(start: DeviceEngine): Plugin {
  return {
    install(app) {
      const { changes, settled } = app.runWithContext(useDeviceDatabase)
      let unmounted = false
      let stopEngine = () => {}

      app.onUnmount(() => {
        unmounted = true
        stopEngine()
      })

      void settled.then((status) => {
        const ready_changes = changes.value

        if (unmounted || status !== 'ready' || !ready_changes) return

        stopEngine = app.runWithContext(() => start(ready_changes))
      })
    }
  }
}
