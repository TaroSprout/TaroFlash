import { throwInDev } from '@/utils/throw-in-dev'
import {
  FINISHES,
  passBody,
  type FinishName,
  type FinishPass,
  type UniformSchema,
  type UniformType,
  type UniformValues
} from './finishes'
import { FRAME_UNIFORMS, fragmentSource, VERTEX_SOURCE } from './glsl/prelude'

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
  draw: (finish: FinishName, pass: FinishPass, frame: PassFrame, values: UniformValues) => boolean
  compile: (finish: FinishName, pass: FinishPass) => boolean
  prepare: (finish: FinishName, pass: FinishPass) => boolean
  dispose: () => void
}

type Program = {
  program: WebGLProgram
  schema: UniformSchema
  locations: Record<string, WebGLUniformLocation | null>
}

const UPLOADS = {
  float: 'uniform1fv',
  vec2: 'uniform2fv',
  vec3: 'uniform3fv',
  vec4: 'uniform4fv'
} as const satisfies Record<UniformType, string>

const TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3])

type Pending = {
  program: WebGLProgram
  vertex: WebGLShader
  fragment: WebGLShader
  label: string
  schema: UniformSchema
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

function sourceOf(finish: FinishName, pass: FinishPass) {
  const spec = FINISHES[finish]
  const body = passBody(spec, pass)

  if (body !== null) return fragmentSource(spec, body)

  throwInDev(`finish ${finish} declares no ${pass} pass`)

  return null
}

function startProgram(gl: FinishGL, finish: FinishName, pass: FinishPass): Pending | null {
  const source = sourceOf(finish, pass)

  if (source === null) return null

  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SOURCE)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, source)
  const program = gl.createProgram()

  if (!vertex || !fragment || !program) return discard(gl, [vertex, fragment], program)

  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'a_pos')
  gl.linkProgram(program)

  const schema = FINISHES[finish].uniforms

  return { program, vertex, fragment, label: `${finish}:${pass}`, schema }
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

  const names = [...FRAME_UNIFORMS, ...Object.keys(pending.schema)]
  const entries = names.map((name) => [name, gl.getUniformLocation(program, name)])

  return { program, schema: pending.schema, locations: Object.fromEntries(entries) }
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

function applyValues(gl: FinishGL, program: Program, values: UniformValues) {
  for (const [name, decl] of Object.entries(program.schema)) {
    gl[UPLOADS[decl.type]](program.locations[name] ?? null, values[name])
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
    draw(finish, pass, frame, values) {
      const program = use(finish, pass)

      if (!program) return false

      fitCanvas(gl.canvas, frame.width, frame.height)
      gl.viewport(0, 0, frame.width, frame.height)
      gl.useProgram(program.program)
      applyFrame(gl, program.locations, frame)
      applyValues(gl, program, values)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      return true
    },
    dispose() {
      programs.forEach((entry) => entry && gl.deleteProgram(entry.program))
      pending.forEach((entry) => discard(gl, [entry.vertex, entry.fragment], entry.program))
      programs.clear()
      pending.clear()
      gl.deleteBuffer(buffer)
    }
  }
}
