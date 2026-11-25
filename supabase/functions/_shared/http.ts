export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
}

export function json(body: unknown, status = 200): Response {
  const text = JSON.stringify(body)

  return new Response(text, {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
}

export function jsonError(code: string, status: number): Response {
  return json({ code }, status)
}

export function err(message: string, status = 400): Response {
  return new Response(message, { status, headers: cors })
}

export async function readBody<Body = unknown>(req: Request): Promise<Body | null> {
  try {
    return await req.json()
  } catch {
    return null
  }
}
