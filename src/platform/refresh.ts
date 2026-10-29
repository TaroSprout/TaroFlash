import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type RefreshHandler = () => Promise<void>

interface RefreshPlugin {
  setRefreshable(options: { on: boolean }): Promise<void>
  endRefreshing(): Promise<void>
  addListener(event: 'refresh', listener: () => void): Promise<PluginListenerHandle>
}

let handler: RefreshHandler | undefined

function setRefreshableWeb(_on: boolean) {}

function onRefreshWeb(_handler: RefreshHandler): () => void {
  return () => {}
}

let plugin: RefreshPlugin | undefined
let listening = false

function getPlugin(): RefreshPlugin {
  plugin ??= registerPlugin<RefreshPlugin>('Refresh')
  return plugin
}

async function runHandler() {
  try {
    await handler?.()
  } catch {
    // Ignore a failed refresh; endRefreshing must still run or the spinner never stops.
  } finally {
    await getPlugin()
      .endRefreshing()
      .catch(() => {}) // A missing plugin or bridge failure must not surface as an unhandled rejection.
  }
}

function setRefreshableApp(on: boolean) {
  const refresh = getPlugin()
  if (!listening) {
    listening = true
    refresh
      .addListener('refresh', () => void runHandler())
      .catch(() => {
        listening = false // Try again on the next call rather than never listening.
      })
  }

  refresh.setRefreshable({ on }).catch(() => {}) // Keep the previous state on failure; never throw into a route change.
}

function onRefreshApp(next: RefreshHandler): () => void {
  handler = next

  return () => {
    // Clear only our own handler, so a stale unregister never drops a newer one.
    if (handler === next) handler = undefined
  }
}

export const setRefreshable: (on: boolean) => void = Capacitor.isNativePlatform()
  ? setRefreshableApp
  : setRefreshableWeb

/** Sets the handler a pull-to-refresh runs. Returns a function that clears it. */
export const onRefresh: (handler: RefreshHandler) => () => void = Capacitor.isNativePlatform()
  ? onRefreshApp
  : onRefreshWeb
