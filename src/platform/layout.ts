import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

type LayoutPluginListener = (message: unknown) => void

interface LayoutContextPlugin {
  addListener(event: 'layout', listener: LayoutPluginListener): Promise<PluginListenerHandle>
  getSnapshot(): Promise<unknown>
  didPaint(options: { revision: number }): Promise<void>
}

let plugin: LayoutContextPlugin | undefined

function getPlugin(): LayoutContextPlugin {
  plugin ??= registerPlugin<LayoutContextPlugin>('LayoutContext')
  return plugin
}

export function listenToLayoutPlugin(listener: LayoutPluginListener): () => void {
  const handle = getPlugin().addListener('layout', listener)

  return () => {
    handle.then((registered) => registered.remove()).catch(() => {})
  }
}

export function getSnapshot(): Promise<unknown> {
  return getPlugin().getSnapshot()
}

export function didPaint({ revision }: { revision: number }): void {
  getPlugin()
    .didPaint({ revision })
    .catch(() => {})
}
