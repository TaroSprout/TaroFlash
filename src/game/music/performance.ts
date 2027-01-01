import logger from '@/utils/logger'
import { createConductor } from './conductor'
import { playSwell } from './instruments/low-strings'
import { playPiano, preparePiano } from './instruments/piano'
import { createMixer, type Mixer } from './mixer'
import { MOODS, type Mood } from './moods'
import type { Note } from './note'
import { PASSAGES } from './passage'
import { QUIET_TONES } from './quiet'
import { TICK_MS } from './timeline'

const HEAD_START = 0.15

const passage_tones = PASSAGES.flatMap(({ way, chords }) => way.tones(chords))
const PIANO_TONES = [...passage_tones, ...QUIET_TONES]

const conductor = createConductor(PASSAGES, Math.random)

export function perform(mood: Mood, context: AudioContext) {
  const mixer = createMixer(context, MOODS[mood].levels)
  let is_over = false
  let ticking: ReturnType<typeof setInterval> | undefined

  preparePiano(PIANO_TONES)
    .then(start)
    .catch((e: Error) => logger.error(e.message, e))

  function start() {
    if (is_over) return

    conductor.begin(mood, context.currentTime + HEAD_START)
    ticking = setInterval(playDue, TICK_MS)
  }

  function playDue() {
    for (const note of conductor.notesDue(context.currentTime)) sound(note, mixer)
  }

  function stop() {
    is_over = true
    clearInterval(ticking)
    mixer.fadeOut()
  }

  return { context, stop }
}

function sound(note: Note, { layers }: Mixer) {
  const to = layers[note.layer]

  if (note.instrument === 'piano') playPiano(note, to)
  else playSwell(note, to)
}
