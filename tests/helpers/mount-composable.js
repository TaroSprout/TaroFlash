import { createApp } from 'vue'

export function mountComposable(setup) {
  const app = createApp({
    setup() {
      setup()
      return () => null
    }
  })
  app.mount(document.createElement('div'))
  return app
}
