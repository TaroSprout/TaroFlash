import { assertEquals, assertRejects } from '@std/assert'
import { transcribeAudioFile, TranscribeError } from './transcribe.ts'

const FILE = new File(['audio'], 'clip.mp3')

const whisperOk = () =>
  new Response(
    JSON.stringify({
      text: 'hi',
      language: 'en',
      segments: [{ start: 0, end: 1, text: ' hi ' }],
      words: [{ word: 'hi', start: 0, end: 1 }]
    }),
    { status: 200 }
  )

// Swap globalThis.fetch for a queue of responses, returning a call counter and a
// restore fn. The last queued response repeats once the queue is exhausted.
function stubFetch(queue: (() => Response)[]) {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => {
    const make = queue[Math.min(calls, queue.length - 1)]
    calls++
    return Promise.resolve(make())
  }
  return {
    callCount: () => calls,
    restore: () => {
      globalThis.fetch = original
    }
  }
}

Deno.test('returns the shaped, trimmed transcript on success', async () => {
  const fetchStub = stubFetch([whisperOk])
  try {
    const result = await transcribeAudioFile(FILE, 'original')
    assertEquals(result.text, 'hi')
    assertEquals(result.segments[0].text, 'hi')
    assertEquals(result.words[0].word, 'hi')
    assertEquals(result.lang, 'en')
    assertEquals(fetchStub.callCount(), 1)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('maps a 413 to file_too_large without retrying', async () => {
  const fetchStub = stubFetch([() => new Response('too big', { status: 413 })])
  try {
    await assertRejects(
      () => transcribeAudioFile(FILE, 'original'),
      TranscribeError,
      'file_too_large'
    )
    assertEquals(fetchStub.callCount(), 1)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('maps a 400 to invalid_audio without retrying', async () => {
  const fetchStub = stubFetch([() => new Response('bad', { status: 400 })])
  try {
    await assertRejects(
      () => transcribeAudioFile(FILE, 'original'),
      TranscribeError,
      'invalid_audio'
    )
    assertEquals(fetchStub.callCount(), 1)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('retries a 429 then succeeds', async () => {
  const fetchStub = stubFetch([() => new Response('busy', { status: 429 }), whisperOk])
  try {
    const result = await transcribeAudioFile(FILE, 'original')
    assertEquals(result.text, 'hi')
    assertEquals(fetchStub.callCount(), 2)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('gives up with rate_limited after exhausting retries on 429', async () => {
  const fetchStub = stubFetch([() => new Response('busy', { status: 429 })])
  try {
    await assertRejects(
      () => transcribeAudioFile(FILE, 'original'),
      TranscribeError,
      'rate_limited'
    )
    assertEquals(fetchStub.callCount(), 3)
  } finally {
    fetchStub.restore()
  }
})

// A fetch that never answers until its request is aborted.
function stubHangingFetch() {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = (_input, init) => {
    calls++
    const signal = (init as { signal?: AbortSignal } | undefined)?.signal
    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })
  }
  return {
    callCount: () => calls,
    restore: () => {
      globalThis.fetch = original
    }
  }
}

Deno.test('a hung attempt is aborted at the per-attempt cap and fails as timeout', async () => {
  const fetchStub = stubHangingFetch()
  try {
    const started = Date.now()
    await assertRejects(
      () =>
        transcribeAudioFile(FILE, 'original', {
          budgetMs: 5_000,
          attemptTimeoutMs: 50,
          minAttemptMs: 10,
          backoffMs: 1
        }),
      TranscribeError,
      'timeout'
    )
    assertEquals(fetchStub.callCount(), 1)
    assertEquals(Date.now() - started < 1_000, true)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('an attempt never outlives the total budget, even under a larger per-attempt cap', async () => {
  const fetchStub = stubHangingFetch()
  try {
    const started = Date.now()
    await assertRejects(
      () =>
        transcribeAudioFile(FILE, 'original', {
          budgetMs: 60,
          attemptTimeoutMs: 10_000,
          minAttemptMs: 10,
          backoffMs: 1
        }),
      TranscribeError,
      'timeout'
    )
    assertEquals(Date.now() - started < 1_000, true)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('no retry starts when the backoff would leave too little budget', async () => {
  const fetchStub = stubFetch([() => new Response('busy', { status: 429 })])
  try {
    const started = Date.now()
    await assertRejects(
      () =>
        transcribeAudioFile(FILE, 'original', {
          budgetMs: 100,
          attemptTimeoutMs: 100,
          minAttemptMs: 80,
          backoffMs: 50
        }),
      TranscribeError,
      'rate_limited'
    )
    // 100 ms left - 50 ms backoff < 80 ms minimum: give up after the first call,
    // without sleeping through the backoff.
    assertEquals(fetchStub.callCount(), 1)
    assertEquals(Date.now() - started < 50, true)
  } finally {
    fetchStub.restore()
  }
})

Deno.test('retries while the budget allows, then stops', async () => {
  const fetchStub = stubFetch([() => new Response('down', { status: 503 })])
  try {
    await assertRejects(
      () =>
        transcribeAudioFile(FILE, 'original', {
          budgetMs: 1_000,
          attemptTimeoutMs: 1_000,
          minAttemptMs: 10,
          backoffMs: 5
        }),
      TranscribeError,
      'upstream_error'
    )
    assertEquals(fetchStub.callCount(), 3)
  } finally {
    fetchStub.restore()
  }
})
