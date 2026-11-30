import { throwInDev } from '@/utils/throw-in-dev'
import { FINISHES, type FinishName, type FinishPass, type FinishUniforms } from './finishes'
import { fragmentSource, VERTEX_SOURCE } from './glsl/prelude'

export type FinishGL = WebGLRenderingContext | WebGL2RenderingContext

export type PassFrame = {
  width: number
  height: number
  dpr: number
  pointer: readonly [number, number]
  active: number
  sweep: number
}

export type FinishRenderer = {
  draw: (
    finish: FinishName,
    pass: FinishPass,
    frame: PassFrame,
    uniforms: FinishUniforms
  ) => boolean
  compile: (finish: FinishName, pass: FinishPass) => boolean
  prepare: (finish: FinishName, pass: FinishPass) => boolean
  dispose: () => void
}

type Program = {
  program: WebGLProgram
  locations: Record<string, WebGLUniformLocation | null>
}

const FRAME_UNIFORMS = ['u_res', 'u_dpr', 'u_pointer', 'u_active', 'u_sweep'] as const

const PALETTE_UNIFORMS = {
  u_base: 'uniform3fv',
  u_highlight: 'uniform3fv',
  u_holo: 'uniform3fv',
  u_sheen_col: 'uniform4fv',
  u_sheen_pos: 'uniform1fv'
} as const satisfies Record<keyof FinishUniforms, string>

const UNIFORM_NAMES = [...FRAME_UNIFORMS, ...Object.keys(PALETTE_UNIFORMS)]

const TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3])

type Pending = {
  program: WebGLProgram
  vertex: WebGLShader
  fragment: WebGLShader
  label: string
}

type ParallelCompile = { COMPLETION_STATUS_KHR: number }

function compileShader(gl: FinishGL, type: number, source: string) {
  const shader = gl.createShader(type)

  if (!shader) return null

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  return shader
}

function discard(gl: FinishGL, shaders: (WebGLShader | null)[], program: WebGLProgram | null) {
  shaders.forEach((shader) => shader && gl.deleteShader(shader))
  if (program) gl.deleteProgram(program)

  return null
}

function startProgram(gl: FinishGL, finish: FinishName, pass: FinishPass): Pending | null {
  const source = fragmentSource(pass, FINISHES[finish].glsl)
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SOURCE)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, source)
  const program = gl.createProgram()

  if (!vertex || !fragment || !program) return discard(gl, [vertex, fragment], program)

  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'a_pos')
  gl.linkProgram(program)

  return { program, vertex, fragment, label: `${finish}:${pass}` }
}

function failureLog(gl: FinishGL, pending: Pending) {
  const shaders = [pending.vertex, pending.fragment]
  const broken = shaders.find((shader) => !gl.getShaderParameter(shader, gl.COMPILE_STATUS))

  if (broken)
    return `finish shader ${pending.label} failed to compile: ${gl.getShaderInfoLog(broken)}`

  return `finish program ${pending.label} failed to link: ${gl.getProgramInfoLog(pending.program)}`
}

function linkedProgram(gl: FinishGL, pending: Pending) {
  if (gl.getProgramParameter(pending.program, gl.LINK_STATUS)) return pending.program

  const log = failureLog(gl, pending)
  gl.deleteProgram(pending.program)
  if (!gl.isContextLost()) throwInDev(log)

  return null
}

function finishProgram(gl: FinishGL, pending: Pending): Program | null {
  const program = linkedProgram(gl, pending)

  gl.deleteShader(pending.vertex)
  gl.deleteShader(pending.fragment)

  if (!program) return null

  const entries = UNIFORM_NAMES.map((name) => [name, gl.getUniformLocation(program, name)])

  return { program, locations: Object.fromEntries(entries) }
}

function bindTriangle(gl: FinishGL) {
  const buffer = gl.createBuffer()

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, TRIANGLE, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  return buffer
}

function applyFrame(gl: FinishGL, at: Program['locations'], frame: PassFrame) {
  gl.uniform2f(at.u_res, frame.width, frame.height)
  gl.uniform1f(at.u_dpr, frame.dpr)
  gl.uniform2f(at.u_pointer, frame.pointer[0], frame.pointer[1])
  gl.uniform1f(at.u_active, frame.active)
  gl.uniform1f(at.u_sweep, frame.sweep)
}

function applyPalette(gl: FinishGL, at: Program['locations'], uniforms: FinishUniforms) {
  for (const [name, method] of Object.entries(PALETTE_UNIFORMS)) {
    const value = uniforms[name as keyof FinishUniforms]
    gl[method](at[name] ?? null, value)
  }
}

function fitCanvas(canvas: FinishGL['canvas'], width: number, height: number) {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
}

export function createRenderer(gl: FinishGL): FinishRenderer {
  const programs = new Map<string, Program | null>()
  const pending = new Map<string, Pending>()
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as ParallelCompile | null
  const buffer = bindTriangle(gl)

  function begin(key: string, finish: FinishName, pass: FinishPass) {
    const started = startProgram(gl, finish, pass)

    if (started) pending.set(key, started)
    else programs.set(key, null)

    return started
  }

  function settle(key: string, started: Pending) {
    const program = finishProgram(gl, started)

    pending.delete(key)
    programs.set(key, program)

    return program
  }

  function use(finish: FinishName, pass: FinishPass) {
    const key = `${finish}:${pass}`

    if (programs.has(key)) return programs.get(key) ?? null

    const started = pending.get(key) ?? begin(key, finish, pass)

    return started ? settle(key, started) : null
  }

  function prepare(finish: FinishName, pass: FinishPass) {
    const key = `${finish}:${pass}`

    if (programs.has(key)) return true

    const started = pending.get(key) ?? begin(key, finish, pass)

    if (!started) return true
    if (parallel && !gl.getProgramParameter(started.program, parallel.COMPLETION_STATUS_KHR))
      return false

    settle(key, started)

    return true
  }

  return {
    compile: (finish, pass) => use(finish, pass) !== null,
    prepare,
    draw(finish, pass, frame, uniforms) {
      const program = use(finish, pass)

      if (!program) return false

      fitCanvas(gl.canvas, frame.width, frame.height)
      gl.viewport(0, 0, frame.width, frame.height)
      gl.useProgram(program.program)
      applyFrame(gl, program.locations, frame)
      applyPalette(gl, program.locations, uniforms)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      return true
    },
    dispose() {
      programs.forEach((entry) => entry && gl.deleteProgram(entry.program))
      pending.forEach((entry) => gl.deleteProgram(entry.program))
      programs.clear()
      pending.clear()
      gl.deleteBuffer(buffer)
    }
  }
}
