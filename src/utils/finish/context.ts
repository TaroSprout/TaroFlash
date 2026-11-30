import { createRenderer, type FinishGL, type FinishRenderer } from './programs'

export type EngineStatus = 'ready' | 'lost' | 'disabled'

export type FinishCanvas = HTMLCanvasElement | OffscreenCanvas

export type CanvasFactory = (offscreen: boolean) => FinishCanvas | null

export type FinishContext = {
  canvas: FinishCanvas
  renderer: FinishRenderer
  transfer: boolean
}

type ContextEvents = {
  onStatus: (status: EngineStatus) => void
}

const CONTEXT_OPTIONS: WebGLContextAttributes = {
  alpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: 'low-power'
}

const MAX_LOSSES = 3
const RESTORE_TIMEOUT = 3000
const IDLE_TEARDOWN = 10_000

export function defaultCanvas(offscreen: boolean): FinishCanvas | null {
  if (!offscreen) return document.createElement('canvas')
  if (typeof OffscreenCanvas === 'undefined') return null

  return new OffscreenCanvas(1, 1)
}

function glOf(canvas: FinishCanvas) {
  const modern = canvas.getContext('webgl2', CONTEXT_OPTIONS) as FinishGL | null

  if (modern) return modern

  return canvas.getContext('webgl', CONTEXT_OPTIONS) as FinishGL | null
}

function openCanvas(factory: CanvasFactory) {
  for (const offscreen of [true, false]) {
    const canvas = factory(offscreen)
    const gl = canvas ? glOf(canvas) : null

    if (canvas && gl)
      return { canvas, gl, transfer: offscreen && 'transferToImageBitmap' in canvas }
  }

  return null
}

type Opened = NonNullable<ReturnType<typeof openCanvas>>

type ContextState = {
  factory: CanvasFactory
  events: ContextEvents
  opened: Opened | null | undefined
  current: FinishContext | null
  status: EngineStatus
  losses: number
  restore_timer?: ReturnType<typeof setTimeout>
  idle_timer?: ReturnType<typeof setTimeout>
  onLost: (event: Event) => void
  onRestored: () => void
}

function setStatus(state: ContextState, next: EngineStatus) {
  if (state.status === next) return

  state.status = next
  state.events.onStatus(next)
}

function disable(state: ContextState) {
  clearTimeout(state.restore_timer)
  teardown(state)
  setStatus(state, 'disabled')
}

function lose(state: ContextState, event: Event) {
  event.preventDefault()
  state.losses += 1
  state.current = null
  setStatus(state, 'lost')

  if (state.losses >= MAX_LOSSES) return disable(state)

  state.restore_timer = setTimeout(disable, RESTORE_TIMEOUT, state)
}

function restore(state: ContextState) {
  if (state.status !== 'lost') return

  clearTimeout(state.restore_timer)
  setStatus(state, 'ready')
}

function open(state: ContextState) {
  if (state.opened !== undefined) return state.opened

  const opened = openCanvas(state.factory)
  state.opened = opened
  opened?.canvas.addEventListener('webglcontextlost', state.onLost)
  opened?.canvas.addEventListener('webglcontextrestored', state.onRestored)

  return opened
}

function acquire(state: ContextState): FinishContext | null {
  if (state.status !== 'ready') return null
  if (state.current) return state.current

  const handle = open(state)

  if (!handle) return null

  const renderer = createRenderer(handle.gl)
  state.current = { canvas: handle.canvas, renderer, transfer: handle.transfer }

  return state.current
}

function teardown(state: ContextState) {
  const opened = state.opened
  clearTimeout(state.idle_timer)

  if (!opened) return

  opened.canvas.removeEventListener('webglcontextlost', state.onLost)
  opened.canvas.removeEventListener('webglcontextrestored', state.onRestored)
  state.current?.renderer.dispose()
  opened.gl.getExtension('WEBGL_lose_context')?.loseContext()
  state.opened = undefined
  state.current = null
}

function retire(state: ContextState) {
  teardown(state)

  if (state.status !== 'lost') return

  clearTimeout(state.restore_timer)
  setStatus(state, 'ready')
}

function scheduleIdle(state: ContextState) {
  clearTimeout(state.idle_timer)
  state.idle_timer = setTimeout(retire, IDLE_TEARDOWN, state)
}

export function createFinishContext(factory: CanvasFactory, events: ContextEvents) {
  const state: ContextState = {
    factory,
    events,
    opened: undefined,
    current: null,
    status: 'ready',
    losses: 0,
    onLost: (event) => lose(state, event),
    onRestored: () => restore(state)
  }

  return {
    acquire: () => acquire(state),
    available: () => state.status !== 'disabled' && open(state) !== null,
    status: () => state.status,
    idle: () => scheduleIdle(state),
    busy: () => clearTimeout(state.idle_timer),
    teardown: () => teardown(state)
  }
}

export type FinishContextManager = ReturnType<typeof createFinishContext>
