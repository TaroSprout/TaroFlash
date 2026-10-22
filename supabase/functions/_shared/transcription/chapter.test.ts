import { assertEquals } from '@std/assert'
import { detectChapters } from './chapter.ts'

// Anthropic's success envelope: a structured-output JSON string in content[0].text.
function ok(chapters: unknown): Response {
  return new Response(JSON.stringify({ content: [{ text: JSON.stringify({ chapters }) }] }), {
    status: 200
  })
}

// Replace global fetch with a fixed response, recording each request's system and
// prompt text so a test can see what the window was told, then restore.
async function withFetch(
  response: () => Response,
  run: (requests: { system: string; prompt: string }[]) => Promise<void>
) {
  const realFetch = globalThis.fetch
  const requests: { system: string; prompt: string }[] = []
  globalThis.fetch = ((_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(init!.body as string)
    requests.push({ system: body.system, prompt: body.messages[0].content })
    return Promise.resolve(response())
  }) as typeof fetch
  try {
    await run(requests)
  } finally {
    globalThis.fetch = realFetch
  }
}

const sentences = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ start: i * 10, text: `s${i}` }))

Deno.test('returns window-relative chapter starts in order', async () => {
  await withFetch(
    () =>
      ok([
        { title: 'One', start_index: 0 },
        { title: 'Two', start_index: 3 }
      ]),
    async () => {
      const result = await detectChapters({ sentences: sentences(5), opensBook: true })
      assertEquals(result, [
        { index: 0, title: 'One' },
        { index: 3, title: 'Two' }
      ])
    }
  )
})

Deno.test('the window that opens the book always opens a chapter at index 0', async () => {
  await withFetch(
    () => ok([{ title: 'One', start_index: 2 }]),
    async () => {
      const result = await detectChapters({ sentences: sentences(5), opensBook: true })
      assertEquals(result, [{ index: 0, title: 'One' }])
    }
  )
})

Deno.test('an opening window with no usable chapter is a failure (null)', async () => {
  await withFetch(
    () => ok([]),
    async () => {
      assertEquals(await detectChapters({ sentences: sentences(3), opensBook: true }), null)
    }
  )
})

Deno.test('a mid-book window may open no new chapter (empty, not null)', async () => {
  await withFetch(
    () => ok([]),
    async () => {
      const result = await detectChapters({
        sentences: sentences(3),
        opensBook: false,
        previousTitle: 'One'
      })
      assertEquals(result, [])
    }
  )
})

Deno.test('a mid-book window keeps a real start index, not forced to 0', async () => {
  await withFetch(
    () => ok([{ title: 'Two', start_index: 2 }]),
    async () => {
      const result = await detectChapters({ sentences: sentences(5), opensBook: false })
      assertEquals(result, [{ index: 2, title: 'Two' }])
    }
  )
})

Deno.test('a mid-book window drops a re-opened running chapter at its edge', async () => {
  await withFetch(
    () =>
      ok([
        { title: ' one ', start_index: 0 },
        { title: 'Two', start_index: 4 }
      ]),
    async () => {
      const result = await detectChapters({
        sentences: sentences(5),
        opensBook: false,
        previousTitle: 'One'
      })
      assertEquals(result, [{ index: 4, title: 'Two' }])
    }
  )
})

Deno.test('drops out-of-range, non-increasing, and untitled starts', async () => {
  await withFetch(
    () =>
      ok([
        { title: 'One', start_index: 0 },
        { title: 'Back', start_index: 0 },
        { title: '', start_index: 1 },
        { title: 'Two', start_index: 2 },
        { title: 'Past', start_index: 9 },
        { title: 'Neg', start_index: -1 }
      ]),
    async () => {
      const result = await detectChapters({ sentences: sentences(4), opensBook: true })
      assertEquals(result, [
        { index: 0, title: 'One' },
        { index: 2, title: 'Two' }
      ])
    }
  )
})

Deno.test('passes the running title and lead/tail context to the model', async () => {
  await withFetch(
    () => ok([]),
    async (requests) => {
      await detectChapters({
        sentences: [{ start: 65, text: 'target line' }],
        opensBook: false,
        previousTitle: 'The Storm',
        lead: ['lead line'],
        tail: ['tail line']
      })
      const { system, prompt } = requests[0]
      assertEquals(system.includes('"The Storm"'), true)
      assertEquals(system.includes('opens the book'), false)
      assertEquals(prompt.includes('lead line'), true)
      assertEquals(prompt.includes('tail line'), true)
      // Only the target line is numbered (and clock-stamped); context is not.
      assertEquals(prompt.includes('0\t[1:05] target line'), true)
      assertEquals(prompt.indexOf('lead line') < prompt.indexOf('target line'), true)
      assertEquals(prompt.indexOf('target line') < prompt.indexOf('tail line'), true)
    }
  )
})

Deno.test('the opening window is told to open at index 0', async () => {
  await withFetch(
    () => ok([{ title: 'One', start_index: 0 }]),
    async (requests) => {
      await detectChapters({ sentences: sentences(2), opensBook: true })
      assertEquals(requests[0].system.includes('opens the book'), true)
    }
  )
})

Deno.test('returns null on an upstream failure', async () => {
  await withFetch(
    () => new Response('boom', { status: 500 }),
    async () => {
      assertEquals(await detectChapters({ sentences: sentences(2), opensBook: false }), null)
    }
  )
})

Deno.test('returns null for an empty window without calling the model', async () => {
  await withFetch(
    () => ok([]),
    async (requests) => {
      assertEquals(await detectChapters({ sentences: [], opensBook: true }), null)
      assertEquals(requests.length, 0)
    }
  )
})
