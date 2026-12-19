import type { Plugin } from 'vue'
import type { Changes, WriteRegistry } from '@/sync'
import { useDeviceDatabase } from './device-database'

export type DeviceEngine = (changes: Changes, writes: WriteRegistry) => () => void

export function startWhenDeviceReady(start: DeviceEngine): Plugin {
  return {
    install(app) {
      const { changes, settled, writes } = app.runWithContext(useDeviceDatabase)
      let unmounted = false
      let stopEngine = () => {}

      app.onUnmount(() => {
        unmounted = true
        stopEngine()
      })

      void settled.then((status) => {
        const ready_changes = changes.value

        if (unmounted || status !== 'ready' || !ready_changes) return

        stopEngine = app.runWithContext(() => start(ready_changes, writes))
      })
    }
  }
}
