import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

type LayoutPluginListener = (message: unknown) => void

export type LayoutSnapshot = { revision: number; snapshot: unknown }

interface LayoutContextPlugin {
  addListener(event: 'layout', listener: LayoutPluginListener): Promise<PluginListenerHandle>
  getSnapshot(): Promise<LayoutSnapshot | null>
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

export async function getSnapshot(): Promise<LayoutSnapshot | null> {
  const result = await getPlugin().getSnapshot()

  if (typeof result?.revision !== 'number') return null

  return result
}

export function didPaint({ revision }: { revision: number }): void {
  getPlugin()
    .didPaint({ revision })
    .catch(() => {})
}
