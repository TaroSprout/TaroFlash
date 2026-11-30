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

function compileShader(gl: FinishGL, type: number, source: string, label: string) {
  const shader = gl.createShader(type)

  if (!shader) return null

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader

  const log = gl.getShaderInfoLog(shader)
  gl.deleteShader(shader)
  if (!gl.isContextLost()) throwInDev(`finish shader ${label} failed to compile: ${log}`)

  return null
}

function linkProgram(gl: FinishGL, vertex: WebGLShader, fragment: WebGLShader, label: string) {
  const program = gl.createProgram()

  if (!program) return null

  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'a_pos')
  gl.linkProgram(program)

  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program

  const log = gl.getProgramInfoLog(program)
  gl.deleteProgram(program)
  if (!gl.isContextLost()) throwInDev(`finish program ${label} failed to link: ${log}`)

  return null
}

function buildProgram(gl: FinishGL, finish: FinishName, pass: FinishPass): Program | null {
  const label = `${finish}:${pass}`
  const source = fragmentSource(pass, FINISHES[finish].glsl)
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SOURCE, label)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, source, label)
  const program = vertex && fragment ? linkProgram(gl, vertex, fragment, label) : null

  if (vertex) gl.deleteShader(vertex)
  if (fragment) gl.deleteShader(fragment)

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
  const buffer = bindTriangle(gl)

  function use(finish: FinishName, pass: FinishPass) {
    const key = `${finish}:${pass}`

    if (programs.has(key)) return programs.get(key) ?? null

    const program = buildProgram(gl, finish, pass)
    programs.set(key, program)

    return program
  }

  return {
    compile: (finish, pass) => use(finish, pass) !== null,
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
      programs.clear()
      gl.deleteBuffer(buffer)
    }
  }
}
