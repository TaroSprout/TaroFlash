import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  markScreenLoading,
  markScreenReady,
  useDockDeclaration,
  useResolvedDock
} from '@/composables/dock/declarations'
import { keySlot } from '@tests/helpers/dock-slots'

let apps
let router
let frames

function runFrames() {
  const pending = frames.splice(0)
  pending.forEach((callback) => callback(0))
}

async function settle() {
  await nextTick()
  runFrames()
  await nextTick()
}

async function createTestRouter(start = 'a') {
  const next = createRouter({
    history: createMemoryHistory(),
    routes: ['a', 'b', 'dashboard'].map((name) => ({
      name,
      path: `/${name}`,
      component: { render: () => null }
    }))
  })
  await next.push({ name: start })
  await next.isReady()

  return next
}

function mountApp(root) {
  const app = createApp(root)
  app.use(router)
  app.mount(document.createElement('div'))
  apps.push(app)

  return app
}

function mountResolved() {
  let resolved
  mountApp(
    defineComponent({
      setup() {
        resolved = useResolvedDock()
        return () => null
      }
    })
  )

  return resolved
}

function mountDeclaration(declare, child) {
  return mountApp(
    defineComponent({
      setup() {
        useDockDeclaration(declare)
        return () => (child ? h(child) : null)
      }
    })
  )
}

beforeEach(async () => {
  apps = []
  frames = []
  vi.stubGlobal('requestAnimationFrame', (callback) => frames.push(callback))
  router = await createTestRouter()
})

afterEach(() => {
  apps.forEach((app) => app.unmount())
  markScreenLoading(null)
  vi.unstubAllGlobals()
})

describe('useResolvedDock', () => {
  test('resolves to the empty dock when nothing is declared', () => {
    const resolved = mountResolved()

    expect(resolved.value).toEqual({
      back_key: false,
      bottom_dock: [],
      side_dock: { top: [], foot: [], phone: true }
    })
  })

  test('reflects a declaration mounted before it started resolving, with no frame needed', () => {
    mountDeclaration(() => ({ back_key: true }))

    expect(mountResolved().value.back_key).toBe(true)
  })

  test('applies a later declaration only once the next frame runs', async () => {
    const resolved = mountResolved()

    mountDeclaration(() => ({ back_key: true }))
    await nextTick()

    expect(resolved.value.back_key).toBe(false)

    runFrames()

    expect(resolved.value.back_key).toBe(true)
  })

  test('batches several changes landing in one tick into a single frame', async () => {
    const resolved = mountResolved()

    mountDeclaration(() => ({ back_key: true }))
    mountDeclaration(() => ({ bottom_dock: [keySlot('a')] }))
    mountDeclaration(() => ({ side_dock: { top: [keySlot('b')] } }))
    await nextTick()

    expect(frames).toHaveLength(1)

    runFrames()

    expect(resolved.value.back_key).toBe(true)
    expect(resolved.value.bottom_dock).toHaveLength(1)
    expect(resolved.value.side_dock.top).toHaveLength(1)
  })

  test('shares one resolved dock across callers on the same router', () => {
    expect(mountResolved()).toBe(mountResolved())
  })
})

describe('useDockDeclaration', () => {
  test('a declaration counts only on the screen it was made on', async () => {
    const resolved = mountResolved()
    mountDeclaration(() => ({ back_key: true }))
    await settle()

    expect(resolved.value.back_key).toBe(true)

    await router.push({ name: 'b' })
    await settle()

    expect(resolved.value.back_key).toBe(false)

    await router.push({ name: 'a' })
    await settle()

    expect(resolved.value.back_key).toBe(true)
  })

  test('a deeper declaration beats the one above it', async () => {
    const resolved = mountResolved()
    const Child = defineComponent({
      setup() {
        useDockDeclaration(() => ({ bottom_dock: [keySlot('child')] }))
        return () => null
      }
    })
    mountDeclaration(() => ({ bottom_dock: [keySlot('parent')] }), Child)
    await settle()

    expect(resolved.value.bottom_dock.map((slot) => slot.key.label)).toEqual(['child'])
  })

  test('falls back to the declaration above once the deeper one unmounts', async () => {
    const resolved = mountResolved()
    const show_child = ref(true)
    const Child = defineComponent({
      setup() {
        useDockDeclaration(() => ({ bottom_dock: [keySlot('child')] }))
        return () => null
      }
    })
    const Parent = defineComponent({
      setup() {
        useDockDeclaration(() => ({ bottom_dock: [keySlot('parent')] }))
        return () => (show_child.value ? h(Child) : null)
      }
    })
    mountApp(Parent)
    await settle()

    show_child.value = false
    await settle()

    expect(resolved.value.bottom_dock.map((slot) => slot.key.label)).toEqual(['parent'])
  })

  test('removes the declaration when its owner unmounts', async () => {
    const resolved = mountResolved()
    const app = mountDeclaration(() => ({ back_key: true }))
    await settle()

    app.unmount()
    apps = apps.filter((mounted) => mounted !== app)
    await settle()

    expect(resolved.value.back_key).toBe(false)
  })

  test('among declarations at the same depth, the one switched on last wins', async () => {
    const resolved = mountResolved()
    const first_on = ref(true)
    const second_on = ref(false)
    mountDeclaration(() => (first_on.value ? { bottom_dock: [keySlot('first')] } : undefined))
    mountDeclaration(() => (second_on.value ? { bottom_dock: [keySlot('second')] } : undefined))
    await settle()

    expect(resolved.value.bottom_dock.map((slot) => slot.key.label)).toEqual(['first'])

    second_on.value = true
    await settle()

    expect(resolved.value.bottom_dock.map((slot) => slot.key.label)).toEqual(['second'])

    first_on.value = false
    await settle()
    first_on.value = true
    await settle()

    expect(resolved.value.bottom_dock.map((slot) => slot.key.label)).toEqual(['first'])
  })

  test('a declaration returning undefined contributes nothing', async () => {
    const resolved = mountResolved()
    mountDeclaration(() => undefined)
    await settle()

    expect(resolved.value.back_key).toBe(false)
  })
})

describe('the loading dock', () => {
  test('a loading screen resolves to the back key alone, ignoring its declarations', async () => {
    const resolved = mountResolved()
    mountDeclaration(() => ({ bottom_dock: [keySlot('a')], side_dock: { top: [keySlot('b')] } }))
    await settle()

    markScreenLoading('a')
    await settle()

    expect(resolved.value).toEqual({
      back_key: true,
      bottom_dock: [],
      side_dock: { top: [], foot: [], phone: true }
    })
  })

  test('marking the screen ready restores its declarations', async () => {
    const resolved = mountResolved()
    mountDeclaration(() => ({ bottom_dock: [keySlot('a')] }))
    markScreenLoading('a')
    await settle()

    markScreenReady('a')
    await settle()

    expect(resolved.value.bottom_dock).toHaveLength(1)
    expect(resolved.value.back_key).toBe(false)
  })

  test('marking a different screen ready leaves the loading dock in place', async () => {
    const resolved = mountResolved()
    markScreenLoading('a')
    await settle()

    markScreenReady('b')
    await settle()

    expect(resolved.value.back_key).toBe(true)
  })

  test('the dashboard never takes the loading dock', async () => {
    router = await createTestRouter('dashboard')
    const resolved = mountResolved()

    markScreenLoading('dashboard')
    await settle()

    expect(resolved.value.back_key).toBe(false)
  })

  test('another screen loading does not affect the current one', async () => {
    const resolved = mountResolved()
    mountDeclaration(() => ({ bottom_dock: [keySlot('a')] }))

    markScreenLoading('b')
    await settle()

    expect(resolved.value.bottom_dock).toHaveLength(1)
  })
})
