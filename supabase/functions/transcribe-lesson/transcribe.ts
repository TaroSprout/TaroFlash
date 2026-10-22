// Whisper transcription core for the async lesson worker. Sends an audio file to
// OpenAI Whisper (verbose_json with segment + word timestamps), converts the
// result to the requested script, and returns the shaped transcript.
//
// Hardened for the background worker: all attempts share one deadline, each has an
// AbortController timeout, and transient failures (429, 5xx, network) are retried
// with backoff while the deadline allows. Terminal
// failures (over-cap, unreadable audio) throw immediately with a typed code the
// worker writes onto the lesson row.

import { scriptConverter, type TargetScript } from '../_shared/transcription/script.ts'

const OPENAI_TRANSCRIBE_URL = 'https://api.openai.com/v1/audio/transcriptions'

// The whole Whisper step — every attempt plus the backoff between them — must
// finish inside one budget. pg_net gives up on the worker call at 150 s (and the
// edge runtime has its own wall-clock), so the budget leaves headroom for the
// download before and the DB writes after.
//
// Each attempt is capped at the smaller of the per-attempt timeout and the time
// left, so a hung upstream fails as a clean `timeout`; and a retry only starts if
// at least `minAttemptMs` would remain after its backoff — a sliver of budget
// can't fit a real transcription, so it would only turn a clear transient code
// into a `timeout`.
export type WhisperTiming = {
  budgetMs: number
  attemptTimeoutMs: number
  minAttemptMs: number
  backoffMs: number
}

const DEFAULT_TIMING: WhisperTiming = {
  budgetMs: 130_000,
  attemptTimeoutMs: 120_000,
  minAttemptMs: 20_000,
  backoffMs: 1_000
}
const MAX_ATTEMPTS = 3

// Codes the FE switches on (mirrored in the upload error taxonomy).
export class TranscribeError extends Error {
  constructor(public code: string) {
    super(code)
    this.name = 'TranscribeError'
  }
}

type WhisperSegment = { start: number; end: number; text: string }
// whisper-1's word tokens are bare: no punctuation and, as far as the API
// examples show, no leading space ({ word: 'Hello' }). Segment `text` is where the
// punctuation lives; the shapers align the two rather than trusting either form.
type WhisperWord = { word: string; start: number; end: number }
type WhisperResponse = {
  text: string
  language?: string
  segments?: WhisperSegment[]
  words?: WhisperWord[]
}

export type TranscribeResult = {
  text: string
  segments: WhisperSegment[]
  words: WhisperWord[]
  lang?: string
}

export async function transcribeAudioFile(
  file: File,
  script: TargetScript,
  timing: Partial<WhisperTiming> = {}
): Promise<TranscribeResult> {
  const data = await callWhisper(file, { ...DEFAULT_TIMING, ...timing })

  // OpenCC maps character-for-character, so converting the full text, each
  // segment, and each word with the same converter keeps them mutually
  // consistent and word timestamps aligned. No-op for 'original'.
  const convert = scriptConverter(script) ?? ((text: string) => text)

  return {
    text: convert(data.text),
    segments: (data.segments ?? []).map((s) => ({
      start: s.start,
      end: s.end,
      text: convert(s.text.trim())
    })),
    words: (data.words ?? []).map((w) => ({
      word: convert(w.word),
      start: w.start,
      end: w.end
    })),
    lang: data.language
  }
}

async function callWhisper(file: File, timing: WhisperTiming): Promise<WhisperResponse> {
  const deadline = Date.now() + timing.budgetMs
  let transientCode = 'upstream_error'

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const timeoutMs = Math.min(timing.attemptTimeoutMs, deadline - Date.now())
    const res = await sendOnce(file, timeoutMs)

    if (res === 'timeout') throw new TranscribeError('timeout')
    if (res === 'network') {
      transientCode = 'upstream_error'
      if (await backoff(attempt, deadline, timing)) continue
      break
    }

    if (res.status >= 200 && res.status < 300) return JSON.parse(res.body) as WhisperResponse

    console.error('Whisper error', res.status, res.body)

    // Terminal — retrying won't help.
    if (res.status === 413) throw new TranscribeError('file_too_large')
    if (res.status === 400) throw new TranscribeError('invalid_audio')

    // Transient — back off and retry 429 / 5xx while the budget allows.
    if (res.status === 429 || res.status >= 500) {
      transientCode = res.status === 429 ? 'rate_limited' : 'upstream_error'
      if (await backoff(attempt, deadline, timing)) continue
      break
    }

    throw new TranscribeError('upstream_error')
  }

  // Out of attempts (or budget) on a transient failure.
  throw new TranscribeError(transientCode)
}

// One Whisper request, body included, under a timeout. Returns the status and
// body, or a sentinel for the two non-HTTP outcomes the caller treats differently
// (abort vs other network error) so it can decide retry-vs-fail without
// inspecting exceptions. The body is read inside the timeout too, so a stalled
// response stream can't outlive the budget.
async function sendOnce(
  file: File,
  timeoutMs: number
): Promise<{ status: number; body: string } | 'timeout' | 'network'> {
  const form = new FormData()
  form.append('file', file)
  form.append('model', 'whisper-1')
  form.append('response_format', 'verbose_json')
  form.append('timestamp_granularities[]', 'segment')
  form.append('timestamp_granularities[]', 'word')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(0, timeoutMs))

  try {
    const res = await fetch(OPENAI_TRANSCRIBE_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}` },
      body: form,
      signal: controller.signal
    })
    return { status: res.status, body: await res.text() }
  } catch {
    return controller.signal.aborted ? 'timeout' : 'network'
  } finally {
    clearTimeout(timer)
  }
}

// Wait before the next attempt, scaling with the attempt number, and say whether
// a retry should follow. No wait after the final attempt (there's no retry left to
// pace), and no retry when the backoff would leave too little budget for it.
async function backoff(attempt: number, deadline: number, timing: WhisperTiming): Promise<boolean> {
  if (attempt >= MAX_ATTEMPTS) return false
  const wait = attempt * timing.backoffMs
  if (deadline - Date.now() - wait < timing.minAttemptMs) return false
  await new Promise((resolve) => setTimeout(resolve, wait))
  return true
}
