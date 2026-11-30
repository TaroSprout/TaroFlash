import { describe, test, expect } from 'vite-plus/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SOURCE = readFileSync(resolve(process.cwd(), 'src/main.ts'), 'utf-8') // importing main.ts would mount the app, so read the source instead

describe('main.ts boot', () => {
  test('never references the retired startup animation warm-up', () => {
    expect(SOURCE).not.toMatch(/warmupAnimations|animations\/warmup/)
  })

  test('loads the motion store before the app mounts, so first-render tweens see its eases and time scale', () => {
    const store_at = SOURCE.indexOf('const motion = useMotionStore(pinia)')
    const load_at = SOURCE.indexOf('motion.load()')
    const mount_at = SOURCE.indexOf("app.mount('#app')")

    expect(store_at).toBeGreaterThan(-1)
    expect(load_at).toBeGreaterThan(store_at)
    expect(load_at).toBeLessThan(mount_at)
  })
})
