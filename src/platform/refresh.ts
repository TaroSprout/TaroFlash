import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type RefreshHandler = () => Promise<void>

interface RefreshPlugin {
  setRefreshable(options: { on: boolean }): Promise<void>
  endRefreshing(): Promise<void>
  addListener(event: 'refresh', listener: () => void): Promise<PluginListenerHandle>
}

let handler: RefreshHandler | undefined

function setRefreshableWeb(_on: boolean) {}

function onRefreshWeb(_handler: RefreshHandler) {}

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
    await getPlugin().endRefreshing()
  }
}

function setRefreshableApp(on: boolean) {
  const refresh = getPlugin()
  if (!listening) {
    listening = true
    void refresh.addListener('refresh', () => void runHandler())
  }

  void refresh.setRefreshable({ on })
}

function onRefreshApp(next: RefreshHandler) {
  handler = next
}

export const setRefreshable: (on: boolean) => void = Capacitor.isNativePlatform()
  ? setRefreshableApp
  : setRefreshableWeb

export const onRefresh: (handler: RefreshHandler) => void = Capacitor.isNativePlatform()
  ? onRefreshApp
  : onRefreshWeb
