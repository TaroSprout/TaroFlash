import { inject, type InjectionKey, type Plugin } from 'vue'
import { createFinishEngine, type FinishEngine, type FinishHost } from '@/utils/finish'
import { browserHost } from './host'

export type FinishEnginePluginOptions = { live: number; resident: number; host?: FinishHost }

export const FINISH_ENGINE: InjectionKey<FinishEngine | null> = Symbol('finish-engine')

function lazyEngine({ host, live, resident }: FinishEnginePluginOptions): FinishEngine {
  let engine: FinishEngine | null = null

  function current() {
    engine ??= createFinishEngine({ host: host ?? browserHost(), live, resident })

    return engine
  }

  return {
    available: () => current().available(),
    status: () => current().status(),
    onStatus: (listener) => current().onStatus(listener),
    createSurface: (input) => current().createSurface(input),
    hold: (finishes) => current().hold(finishes),
    destroy: () => engine?.destroy()
  }
}

export function finishEnginePlugin(options: FinishEnginePluginOptions): Plugin {
  const engine = lazyEngine(options)

  return {
    install(app) {
      app.provide(FINISH_ENGINE, engine)
    }
  }
}

export function useFinishEngine() {
  return inject(FINISH_ENGINE, null)
}
