import { onBeforeUnmount, onMounted, ref, type ShallowRef } from 'vue'
import { localPoint } from '@/layout-context'
import {
  FINISHES,
  type EngineStatus,
  type FinishName,
  type FinishRender,
  type FinishSurface,
  type SurfaceCanvases
} from '@/utils/finish'
import { useFinishEngine } from './engine-key'

type FinishSurfaceOptions = {
  finish: FinishName
  hover: () => boolean
  root: Readonly<ShallowRef<HTMLElement | null>>
  base: Readonly<ShallowRef<HTMLCanvasElement | null>>
  lights: Readonly<ShallowRef<HTMLCanvasElement[] | null>>
}

function canvasesOf(options: FinishSurfaceOptions): SurfaceCanvases | null {
  const base = options.base.value
  const rendered = options.lights.value ?? []
  const lights = FINISHES[options.finish].lights.map(({ pass }) =>
    rendered.find((canvas) => canvas.dataset.pass === pass)
  )

  if (!base || !lights.every((canvas): canvas is HTMLCanvasElement => canvas !== undefined)) {
    return null
  }

  return { base, lights }
}

function zeroCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0
  canvas.height = 0
}

function zeroCanvases(options: FinishSurfaceOptions) {
  const base = options.base.value
  const lights = options.lights.value ?? []

  if (base) zeroCanvas(base)
  lights.forEach(zeroCanvas)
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
  const engine = useFinishEngine()

  const render = ref<FinishRender>(engine?.available() ? 'webgl' : 'css')
  let surface: FinishSurface | null = null
  let offStatus: (() => void) | null = null

  const pointer = useFinishPointer(options, () => surface)

  onMounted(attach)
  onBeforeUnmount(teardown)

  function attach() {
    const canvases = canvasesOf(options)
    const root = options.root.value

    if (!engine || render.value !== 'webgl' || !canvases || !root) return fallBack()

    offStatus = engine.onStatus(onStatus)
    surface = engine.createSurface({
      finish: options.finish,
      root,
      canvases,
      onFallback: fallBack
    })

    if (!surface) fallBack()
  }

  function dispose() {
    surface?.dispose()
    surface = null
  }

  function fallBack() {
    dispose()
    zeroCanvases(options)
    render.value = 'css'
  }

  function teardown() {
    offStatus?.()
    offStatus = null
    dispose()
    zeroCanvases(options)
  }

  function onStatus(status: EngineStatus) {
    if (status === 'disabled') fallBack()
  }

  return { render, ...pointer }
}
