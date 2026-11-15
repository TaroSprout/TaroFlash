import type { SentenceWords } from '@/utils/transcript'
import type { ParagraphGeometry } from '@/utils/reader/measure'

const signatures = new WeakMap<SentenceWords, string>()

/**
 * Everything about a paragraph that changes its measured geometry: its position,
 * its words with their displays and readings, and the translation its bands show.
 * Two paragraphs with one signature measure the same at one layout.
 */
function signatureOf(paragraph: SentenceWords): string {
  let signature = signatures.get(paragraph)
  if (signature === undefined) {
    const words = paragraph.words
      .map((word) => `${word.index}\u0001${word.display}\u0001${word.reading ?? ''}`)
      .join('\u0002')
    signature = `${paragraph.index}\u0003${paragraph.translation ?? ''}\u0003${words}`
    signatures.set(paragraph, signature)
  }
  return signature
}

export function createGeometryCache() {
  const cache = new Map<string, Map<string, ParagraphGeometry>>()
  const gap_cache = new Map<string, number>()

  // A book's geometry this layout already holds, by paragraph position.
  function fromCache(key: string, paragraphs: SentenceWords[]): Map<number, ParagraphGeometry> {
    const store = cache.get(key)
    const map = new Map<number, ParagraphGeometry>()

    if (!store) return map

    paragraphs.forEach((paragraph, position) => {
      const signature = signatureOf(paragraph)
      const geometry = store.get(signature)
      if (geometry) map.set(position, geometry)
    })
    return map
  }

  function remember(key: string, paragraph: SentenceWords, geometry: ParagraphGeometry) {
    const store = cache.get(key) ?? new Map<string, ParagraphGeometry>()
    const signature = signatureOf(paragraph)
    store.set(signature, geometry)
    cache.set(key, store)
  }

  // Only the geometry of the paragraphs still in play is worth keeping.
  function prune(paragraphs: SentenceWords[]) {
    const live = new Set<string>()
    for (const paragraph of paragraphs) {
      const signature = signatureOf(paragraph)
      live.add(signature)
    }
    for (const store of cache.values()) {
      const stale = [...store.keys()].filter((signature) => !live.has(signature))
      stale.forEach((signature) => store.delete(signature))
    }
  }

  function gapOf(key: string): number {
    return gap_cache.get(key) ?? 0
  }

  function rememberGap(key: string, value: number) {
    gap_cache.set(key, value)
  }

  return { fromCache, remember, prune, gapOf, rememberGap }
}
