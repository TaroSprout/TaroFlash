export const PHRASE = 4

export function isPhraseEnd(index: number): boolean {
  return index % PHRASE === PHRASE - 1
}
