import { createClient } from '@supabase/supabase-js'
import { cors, err } from './http.ts'

export type AuthedUser = { id: string; email?: string | null }

export type AuthDeps = {
  getUser: (authHeader: string) => Promise<AuthedUser | null>
}

export type Authenticated = { user: AuthedUser; authHeader: string }

export async function getUserFromHeader(authHeader: string): Promise<AuthedUser | null> {
  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const options = { global: { headers: { Authorization: authHeader } } }
  const userClient = createClient(url, anonKey, options)
  const { data, error } = await userClient.auth.getUser()

  if (error) return null

  return data.user
}

export async function authenticate(
  req: Request,
  deps: AuthDeps
): Promise<Authenticated | Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return err('Method Not Allowed', 405)

  const authHeader = req.headers.get('Authorization')

  if (!authHeader) return err('Unauthorized', 401)

  const user = await deps.getUser(authHeader)

  if (!user) return err('Unauthorized', 401)

  return { user, authHeader }
}
