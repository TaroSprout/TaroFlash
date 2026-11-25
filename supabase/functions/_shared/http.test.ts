import { assertEquals } from '@std/assert'
import { cors, err, json, jsonError, readBody } from './http.ts'

function bodyRequest(body: string): Request {
  return new Request('http://localhost', { method: 'POST', body })
}

Deno.test('json answers 200 with the cors headers and a JSON content type', async () => {
  const res = json({ ok: true })
  const contentType = res.headers.get('Content-Type')
  const origin = res.headers.get('Access-Control-Allow-Origin')
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(contentType, 'application/json')
  assertEquals(origin, cors['Access-Control-Allow-Origin'])
  assertEquals(body, { ok: true })
})

Deno.test('json honours a custom status', async () => {
  const res = json({ n: 1 }, 201)

  assertEquals(res.status, 201)
  await res.body?.cancel()
})

Deno.test('jsonError wraps the code in a JSON body with the status', async () => {
  const res = jsonError('no_plan', 402)
  const contentType = res.headers.get('Content-Type')
  const body = await res.json()

  assertEquals(res.status, 402)
  assertEquals(contentType, 'application/json')
  assertEquals(body, { code: 'no_plan' })
})

Deno.test('err answers a plain-text message, 400 by default, with cors headers', async () => {
  const res = err('Bad Request')
  const allowHeaders = res.headers.get('Access-Control-Allow-Headers')
  const contentType = res.headers.get('Content-Type')
  const text = await res.text()

  assertEquals(res.status, 400)
  assertEquals(allowHeaders, cors['Access-Control-Allow-Headers'])
  assertEquals(contentType?.startsWith('text/plain'), true)
  assertEquals(text, 'Bad Request')
})

Deno.test('err honours a custom status', async () => {
  const res = err('Unauthorized', 401)

  assertEquals(res.status, 401)
  await res.body?.cancel()
})

Deno.test('readBody parses a JSON body', async () => {
  const req = bodyRequest('{"a":1}')

  const body = await readBody(req)

  assertEquals(body, { a: 1 })
})

Deno.test('readBody returns null for a body that is not JSON', async () => {
  const malformedReq = bodyRequest('{nope')
  const emptyReq = bodyRequest('')
  const malformed = await readBody(malformedReq)
  const empty = await readBody(emptyReq)

  assertEquals(malformed, null)
  assertEquals(empty, null)
})

Deno.test('readBody returns null for a literal null body', async () => {
  const req = bodyRequest('null')
  const body = await readBody(req)

  assertEquals(body, null)
})
