import type { Plugin } from 'vue'
import type { SyncPort } from '@/sync'
import { useDeviceDatabaseHandle } from './device-engine'

export type SyncEngineStart = (sync: SyncPort) => () => void

export function startWhenDeviceReady(start: SyncEngineStart): Plugin {
  return {
    install(app) {
      const { state, settled } = app.runWithContext(useDeviceDatabaseHandle)
      let unmounted = false
      let stopEngine = () => {}

      app.onUnmount(() => {
        unmounted = true
        stopEngine()
      })

      void settled.then((status) => {
        const engine = state.value.engine

        if (unmounted || status !== 'ready' || !engine) return

        stopEngine = app.runWithContext(() => start(engine.sync))
      })
    }
  }
}
