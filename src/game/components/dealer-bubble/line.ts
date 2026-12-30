export type Phrase = { text: string; tone?: 'target' }

export type Thought = readonly Phrase[]

export const TARGET_SLOT = '{target}'

export function thoughtsWith(line: string, target: string): Thought[] {
  return line.split('\n').map((thought) => phrasesOf(thought, target))
}

function phrasesOf(thought: string, target: string): Thought {
  const [before, ...after] = thought.split(TARGET_SLOT)
  const asked: Phrase = { text: target, tone: 'target' }
  const phrases = [{ text: before }, ...after.flatMap((text) => [asked, { text }])]

  return phrases.filter(({ text }) => text !== '')
}
