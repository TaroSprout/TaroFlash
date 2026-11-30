import { onBeforeUnmount, onMounted, onUpdated, ref, type ShallowRef } from 'vue'
import { localPoint } from '@/layout-context'
import { useMotionStore } from '@/stores/motion'
import {
  FINISHES,
  configureFinishEngine,
  createSurface,
  finishEngineAvailable,
  onEngineStatus,
  type EngineStatus,
  type FinishName,
  type FinishSurface,
  type SurfaceCanvases
} from '@/utils/finish'

export type FinishRender = 'webgl' | 'css'

type FinishSurfaceOptions = {
  finish: () => FinishName
  sweep: () => boolean
  hover: () => boolean
  root: Readonly<ShallowRef<HTMLElement | null>>
  base: Readonly<ShallowRef<HTMLCanvasElement | null>>
}

type SurfaceSlot = {
  surface: FinishSurface | null
  finish: FinishName | null
  lights: (HTMLCanvasElement | null)[]
}

export function engineConfig(motion: ReturnType<typeof useMotionStore>) {
  return {
    live: motion.factors.finish_live,
    resident: motion.factors.finish_resident,
    reduced_motion: motion.prefers_reduced_motion
  }
}

function canvasesOf(slot: SurfaceSlot, base: HTMLCanvasElement | null, finish: FinishName) {
  const count = FINISHES[finish].lights.length
  const lights = slot.lights.slice(0, count)

  if (!base || lights.length < count || lights.some((light) => !light?.isConnected)) return null

  const canvases: SurfaceCanvases = { base, lights: lights as HTMLCanvasElement[] }

  return canvases
}

function useFinishPointer(options: FinishSurfaceOptions, current: () => FinishSurface | null) {
  function onPointer(event: PointerEvent) {
    const surface = current()
    const root = options.root.value

    if (!options.hover() || !surface || !root) return

    const { x, y } = localPoint(root, event)
    surface.point(x, y)
  }

  function onLeave() {
    current()?.release()
  }

  function onLift(event: PointerEvent) {
    if (event.pointerType === 'touch') onLeave()
  }

  return { onPointer, onLeave, onLift }
}

export function useFinishSurface(options: FinishSurfaceOptions) {
  const motion = useMotionStore()
  const config = engineConfig(motion)
  configureFinishEngine(config)

  const render = ref<FinishRender>(finishEngineAvailable() ? 'webgl' : 'css')
  const slot: SurfaceSlot = { surface: null, finish: null, lights: [] }

  const pointer = useFinishPointer(options, () => slot.surface)

  const offStatus = onEngineStatus(onStatus)
  onMounted(attach)
  onUpdated(update)
  onBeforeUnmount(teardown)

  function attach() {
    const finish = options.finish()
    const canvases = canvasesOf(slot, options.base.value, finish)
    const root = options.root.value

    if (render.value !== 'webgl' || !canvases || !root) return

    slot.finish = finish
    slot.surface = createSurface({ finish, root, canvases, onFallback: fallBack })

    if (!slot.surface) return fallBack()

    const sweep = options.sweep()
    slot.surface.sweep(sweep)
  }

  function update() {
    if (slot.surface && slot.finish !== options.finish()) detach()
    if (!slot.surface) attach()

    const sweep = options.sweep()
    slot.surface?.refresh()
    slot.surface?.sweep(sweep)
  }

  function detach() {
    slot.surface?.dispose()
    slot.surface = null
    slot.finish = null
  }

  function fallBack() {
    detach()
    render.value = 'css'
  }

  function teardown() {
    offStatus()
    detach()
  }

  function onStatus(status: EngineStatus) {
    if (status === 'disabled') fallBack()
  }

  function bindLight(index: number, el: unknown) {
    if (el instanceof HTMLCanvasElement) slot.lights[index] = el
  }

  function refresh() {
    slot.surface?.refresh()
  }

  return { render, refresh, bindLight, ...pointer }
}
