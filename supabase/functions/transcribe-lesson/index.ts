// transcribe-lesson: kick off (or retry) async transcription, and run one phase
// of it when the DB chain asks.
//
// Member-initiated (admin-gated, caller's JWT):
//   { action: 'start',  collection_id, title, audio_path, script?, chunks? }
//   { action: 'retry',  lesson_id }
//     → 202 { lesson }. The row is created/reset to `processing`; the DB chain
//       trigger then drives transcription phase by phase. The FE polls the row.
//
// Internal (service-role only, invoked by the chain trigger via pg_net):
//   { action: 'process', lesson_id }
//     → 200 { ok }. Runs the single phase the row is on and returns. Advancing
//       the phase fires the next 'process'; settling ends the chain.
//
// The OpenAI/Anthropic keys never reach the client.

import {
  cors,
  requireCapability as defaultRequireCapability
} from '../_shared/require-capability.ts'
import { assertServiceRole } from '../_shared/assert-service-role.ts'
import { isTargetScript } from '../_shared/transcription/script.ts'
import { processLessonPhase, serviceClient } from './worker.ts'
import { type SupabaseClient } from '@supabase/supabase-js'

function jsonError(code: string, status: number): Response {
  return new Response(JSON.stringify({ code }), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
}

function accepted(lesson: unknown): Response {
  return new Response(JSON.stringify({ lesson }), {
    status: 202,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
}

// Injectable gate for tests — real callers never pass this, so the shared
// requireCapability() (and its real network calls) is untouched in production.
export type Deps = { requireCapability?: typeof defaultRequireCapability }

export async function handler(req: Request, deps: Deps = {}): Promise<Response> {
  const requireCapability = deps.requireCapability ?? defaultRequireCapability

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors })
  }
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: cors })
  }

  const body = await req.json().catch(() => ({}))

  // 'process' is the internal step-runner: it authenticates by the service-role
  // key the chain trigger sends, NOT by a member JWT, so it's handled before the
  // admin gate that 'start'/'retry' go through.
  if (body?.action === 'process') return handleProcess(req, body)

  const auth = await requireCapability(req, 'can_read_lesson_audio')
  if ('error' in auth) return auth.error

  if (body?.action === 'start') return handleStart(body, auth.userClient)
  if (body?.action === 'retry') return handleRetry(body, auth.admin, auth.userClient)
  return jsonError('bad_request', 400)
}

if (import.meta.main) {
  Deno.serve((req) => handler(req))
}

async function handleStart(
  body: Record<string, unknown>,
  userClient: SupabaseClient
): Promise<Response> {
  const { collection_id, title, audio_path } = body
  if (!collection_id || !title || !audio_path) return jsonError('missing_fields', 400)

  const script = isTargetScript(body.script) ? body.script : 'original'
  // The chunk manifest is built client-side (ffmpeg.wasm). An empty/absent one
  // means a short file: create_pending_lesson synthesises a single chunk pointing
  // at audio_path, so the worker's loop is uniform either way.
  const chunks = Array.isArray(body.chunks) ? body.chunks : []

  // Create the pending row under the caller's JWT: create_pending_lesson is the
  // gate (members can't insert lessons directly) and re-checks the capability,
  // collection ownership, and that every audio path is in the caller's own
  // folder, stamping member_id itself. The INSERT (status='processing',
  // phase='transcribing') fires the chain trigger — the first 'process' call —
  // so there's nothing to background here; we just return the row.
  const { data: lesson, error } = await userClient
    .rpc('create_pending_lesson', {
      p_collection_id: collection_id,
      p_title: title,
      p_audio_path: audio_path,
      p_script: script,
      p_chunks: chunks
    })
    .single<{ id: number }>()

  if (error || !lesson) {
    console.error('create_pending_lesson failed', error?.message)
    // 42501: refused — no capability, someone else's collection, or audio
    // outside the caller's own folder.
    if (error?.code === '42501') return jsonError('forbidden', 403)
    return jsonError('create_failed', 400)
  }

  return accepted(lesson)
}

async function handleRetry(
  body: Record<string, unknown>,
  admin: SupabaseClient,
  userClient: SupabaseClient
): Promise<Response> {
  const { lesson_id } = body
  if (!lesson_id) return jsonError('missing_fields', 400)

  // Read under the caller's JWT — RLS guarantees they can only retry their own.
  // phase + chunk_cursor are the position the row died on (both preserved by
  // settleFailed / the reaper); a null phase is a pre-resume failure.
  const { data: lesson, error } = await userClient
    .from('lessons')
    .select('id, phase, chunk_cursor')
    .eq('id', lesson_id)
    .single<{ id: number; phase: string | null; chunk_cursor: number | null }>()

  if (error || !lesson) return jsonError('not_found', 404)

  const reset = lesson.phase
    ? await resumeRetry(admin, lesson.id)
    : await restartRetry(admin, lesson.id)
  if (!reset) return jsonError('retry_failed', 400)

  return accepted({ id: lesson.id, ...reset })
}

// Resume the chain in place: keep the stored sentences and the phase/cursor the
// row died on, and only clear the failure. Re-processing the unit it died on is
// idempotent — a replayed transcribe chunk drops its own overlap, and every
// enrichment write is keyed by ordinal — so no sentence doubles up. The status
// flip back to 'processing' is what re-fires the chain trigger.
async function resumeRetry(
  admin: SupabaseClient,
  id: number
): Promise<Record<string, unknown> | null> {
  const reset = { status: 'processing', error_code: null }

  const { error } = await admin
    .from('lessons')
    .update({ ...reset, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    console.error('retry resume failed', error.message)
    return null
  }
  return reset
}

// Restart from the top for a pre-resume failure with no recorded phase. The
// existing sentences MUST be cleared before the cursor resets — transcription
// appends by ordinal, so resuming over stored sentences would duplicate content.
async function restartRetry(
  admin: SupabaseClient,
  id: number
): Promise<Record<string, unknown> | null> {
  const { error: clearError } = await admin.from('lesson_sentences').delete().eq('lesson_id', id)
  if (clearError) {
    console.error('retry sentence clear failed', clearError.message)
    return null
  }

  const reset = { status: 'processing', phase: 'transcribing', chunk_cursor: 0, error_code: null }

  const { error } = await admin
    .from('lessons')
    .update({ ...reset, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    console.error('retry reset failed', error.message)
    return null
  }
  return reset
}

/**
 * Always 200 once authorized — `processLessonPhase` settles the row itself,
 * so the chain never retries on our response.
 */
async function handleProcess(req: Request, body: Record<string, unknown>): Promise<Response> {
  const denied = assertServiceRole(req)
  if (denied) return denied

  const lessonId = Number(body.lesson_id)
  if (!Number.isFinite(lessonId)) return jsonError('missing_fields', 400)

  await processLessonPhase(serviceClient(), lessonId)

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
}
