import { createApp } from 'vue'

export function mountComposable(setup, { provide, plugins = [], attachTo } = {}) {
  const app = createApp({
    setup() {
      setup()
      return () => null
    }
  })
  plugins.forEach((plugin) => app.use(plugin))
  if (provide) {
    const entries = Array.isArray(provide) ? provide : Object.entries(provide)
    entries.forEach(([key, value]) => app.provide(key, value))
  }
  app.mount(attachTo ?? document.createElement('div'))
  return app
}
