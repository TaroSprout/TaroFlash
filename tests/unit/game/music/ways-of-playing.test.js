import { describe, test, expect } from 'vite-plus/test'
import { PASSAGES } from '@/game/music/passage'
import { seeded } from '@tests/helpers/seeded'

const TIMES = 200

function soundedBy({ way, chords, beat }) {
  const random = seeded(7)
  const passes = Array.from({ length: TIMES }, () => way.begin())

  return passes.flatMap((play) =>
    chords.flatMap((chord, index) => play({ chord, index, beat, has_tune: true, random }))
  )
}

function nameOf({ key, ring }) {
  return `${key}@${ring}`
}

describe('the ways of playing', () => {
  test.each(PASSAGES.map((passage, i) => [i, passage]))(
    'passage %i lists every piano note it can play',
    (_, passage) => {
      const listed = new Set(passage.way.tones(passage.chords).map(nameOf))
      const sounded = new Set(soundedBy(passage).map(nameOf))
      const unlisted = [...sounded].filter((name) => !listed.has(name))

      expect(sounded.size).toBeGreaterThan(0)
      expect(unlisted).toEqual([])
    }
  )
})
