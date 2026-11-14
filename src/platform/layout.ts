import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type LayoutPluginEvent = 'measure' | 'rotate' | 'chip'

type LayoutPluginListener = (message: unknown) => void

interface LayoutContextPlugin {
  addListener(
    event: LayoutPluginEvent,
    listener: LayoutPluginListener
  ): Promise<PluginListenerHandle>
}

let plugin: LayoutContextPlugin | undefined

function getPlugin(): LayoutContextPlugin {
  plugin ??= registerPlugin<LayoutContextPlugin>('LayoutContext')
  return plugin
}

export function listenToLayoutPlugin(
  event: LayoutPluginEvent,
  listener: LayoutPluginListener
): () => void {
  const handle = getPlugin().addListener(event, listener)

  return () => {
    handle.then((registered) => registered.remove()).catch(() => {})
  }
}
