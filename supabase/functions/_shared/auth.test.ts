import { assertEquals } from '@std/assert'
import { authenticate, type AuthDeps } from './auth.ts'
import { cors } from './http.ts'
import { postRequest } from './test-utils.ts'

const USER = { id: 'user-1', email: 'a@b.c' }

function makeDeps(user: typeof USER | null = USER) {
  const seen: string[] = []
  const deps: AuthDeps = {
    getUser: (authHeader) => {
      seen.push(authHeader)
      return Promise.resolve(user)
    }
  }

  return { deps, seen }
}

function methodRequest(method: string): Request {
  return new Request('http://localhost', { method, headers: { Authorization: 'Bearer t' } })
}

Deno.test('authenticate answers an OPTIONS preflight with 204 and the cors headers', async () => {
  const { deps, seen } = makeDeps()

  const req = methodRequest('OPTIONS')
  const res = (await authenticate(req, deps)) as Response
  const origin = res.headers.get('Access-Control-Allow-Origin')

  assertEquals(res.status, 204)
  assertEquals(origin, cors['Access-Control-Allow-Origin'])
  assertEquals(seen, [])
})

Deno.test('authenticate rejects a non-POST method with 405 before resolving the user', async () => {
  const { deps, seen } = makeDeps()

  const req = methodRequest('GET')
  const res = (await authenticate(req, deps)) as Response

  assertEquals(res.status, 405)
  assertEquals(seen, [])
  await res.body?.cancel()
})

Deno.test('authenticate rejects a missing Authorization header with 401', async () => {
  const { deps, seen } = makeDeps()
  const req = postRequest({}, {})

  const res = (await authenticate(req, deps)) as Response

  assertEquals(res.status, 401)
  assertEquals(seen, [])
  await res.body?.cancel()
})

Deno.test('authenticate rejects a token that resolves to no user with 401', async () => {
  const { deps, seen } = makeDeps(null)
  const req = postRequest({}, { Authorization: 'Bearer bad' })

  const res = (await authenticate(req, deps)) as Response

  assertEquals(res.status, 401)
  assertEquals(seen, ['Bearer bad'])
  await res.body?.cancel()
})

Deno.test('authenticate returns the user and the header it resolved', async () => {
  const { deps, seen } = makeDeps()
  const req = postRequest({}, { Authorization: 'Bearer good' })

  const result = await authenticate(req, deps)

  assertEquals(result, { user: USER, authHeader: 'Bearer good' })
  assertEquals(seen, ['Bearer good'])
})
