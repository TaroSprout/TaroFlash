import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const { execFileSync, spawn, createServer, connect } = vi.hoisted(() => ({
  execFileSync: vi.fn(),
  spawn: vi.fn(),
  createServer: vi.fn(),
  connect: vi.fn()
}))

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, default: { ...actual, execFileSync, spawn }, execFileSync, spawn }
})
vi.mock('node:net', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, default: { ...actual, createServer, connect }, createServer, connect }
})

class Exit extends Error {
  constructor(code) {
    super(`exit ${code}`)
    this.code = code
  }
}

let children
let signalHandlers
let exitSpy
let errorSpy
let fetchMock
let portFree
let answeringHosts

function fakeServer() {
  const server = new EventEmitter()
  server.listen = (_port, onListening) => {
    if (portFree) onListening()
    else server.emit('error', new Error('EADDRINUSE'))
  }
  server.close = (onClose) => onClose()
  return server
}

function fakeSocket({ host }) {
  const socket = new EventEmitter()
  socket.destroy = vi.fn()
  queueMicrotask(() => {
    if (answeringHosts.includes(host)) socket.emit('connect')
    else socket.emit('error', new Error('ECONNREFUSED'))
  })
  return socket
}

function fakeChild() {
  const child = new EventEmitter()
  child.kill = vi.fn()
  children.push(child)
  return child
}

function run() {
  return import('../../../scripts/ios-dev.mjs')
}

beforeEach(() => {
  vi.resetModules()
  children = []
  signalHandlers = {}
  portFree = true
  answeringHosts = []
  execFileSync.mockReset().mockReturnValue('192.168.1.42\n')
  spawn.mockReset().mockImplementation(fakeChild)
  createServer.mockReset().mockImplementation(fakeServer)
  connect.mockReset().mockImplementation(fakeSocket)
  fetchMock = vi.fn().mockResolvedValue(new Response(''))
  vi.stubGlobal('fetch', fetchMock)
  exitSpy = vi.spyOn(process, 'exit').mockImplementation((code) => {
    throw new Exit(code)
  })
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(process, 'on').mockImplementation((event, handler) => {
    signalHandlers[event] = handler
    return process
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ios-dev', () => {
  test('reads the LAN address from en0', async () => {
    await run()
    expect(execFileSync).toHaveBeenCalledWith('ipconfig', ['getifaddr', 'en0'], {
      encoding: 'utf8'
    })
  })

  test('checks local Supabase before starting anything', async () => {
    await run()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:54321')
  })

  test('starts vp dev on all hosts with a strict port through doppler', async () => {
    await run()
    expect(spawn).toHaveBeenNthCalledWith(
      1,
      'doppler',
      ['run', '--', 'vp', 'dev', '--host', '--port', '5173', '--strictPort'],
      { stdio: 'inherit' }
    )
  })

  test('runs cap with live reload against the trimmed en0 address', async () => {
    await run()
    expect(spawn).toHaveBeenNthCalledWith(
      2,
      'cap',
      ['run', 'ios', '--live-reload', '--host', '192.168.1.42', '--port', '5173'],
      { stdio: 'inherit' }
    )
  })

  test('exits with an error when en0 has no address', async () => {
    execFileSync.mockImplementation(() => {
      throw new Error('ipconfig failed')
    })
    await expect(run()).rejects.toEqual(new Exit(1))
    expect(errorSpy).toHaveBeenCalledWith(
      'No LAN address on en0. Connect the Mac to a network on en0.'
    )
    expect(spawn).not.toHaveBeenCalled()
  })

  test('exits with an error when Supabase does not answer', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))
    await expect(run()).rejects.toEqual(new Exit(1))
    expect(errorSpy).toHaveBeenCalledWith(
      'Supabase does not answer at http://localhost:54321. Start the services, then run ios:dev again.'
    )
    expect(spawn).not.toHaveBeenCalled()
  })

  test('exits with an error when the dev port is taken', async () => {
    portFree = false
    await expect(run()).rejects.toEqual(new Exit(1))
    expect(errorSpy).toHaveBeenCalledWith(
      'Port 5173 is in use. Stop the other dev server, then run ios:dev again.'
    )
    expect(spawn).not.toHaveBeenCalled()
  })

  test.each(['127.0.0.1', '::1'])(
    'exits with an error when a server holds the dev port on %s only',
    async (host) => {
      answeringHosts = [host]
      await expect(run()).rejects.toEqual(new Exit(1))
      expect(errorSpy).toHaveBeenCalledWith(
        'Port 5173 is in use. Stop the other dev server, then run ios:dev again.'
      )
      expect(spawn).not.toHaveBeenCalled()
    }
  )

  test('stops vite with the cap exit code when cap exits', async () => {
    await run()
    const [vite, cap] = children
    expect(() => cap.emit('exit', 3)).toThrow(new Exit(3))
    expect(vite.kill).toHaveBeenCalledWith('SIGTERM')
  })

  test('exits with the vite exit code when vite exits', async () => {
    await run()
    expect(() => children[0].emit('exit', 2)).toThrow(new Exit(2))
    expect(exitSpy).toHaveBeenCalledWith(2)
  })

  test('stops vite and exits 130 on SIGINT', async () => {
    await run()
    expect(() => signalHandlers.SIGINT()).toThrow(new Exit(130))
    expect(children[0].kill).toHaveBeenCalledWith('SIGTERM')
  })

  test('stops vite and exits 143 on SIGTERM', async () => {
    await run()
    expect(() => signalHandlers.SIGTERM()).toThrow(new Exit(143))
    expect(children[0].kill).toHaveBeenCalledWith('SIGTERM')
  })
})
