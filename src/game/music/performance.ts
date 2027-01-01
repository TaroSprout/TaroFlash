import logger from '@/utils/logger'
import { createConductor } from './conductor'
import { playSwell } from './instruments/low-strings'
import { playPiano, preparePiano } from './instruments/piano'
import { createMixer, type Mixer } from './mixer'
import type { Note } from './note'
import { PASSAGES } from './passage'
import { QUIET_KEYS } from './quiet'
import { SCENES, type MusicScene } from './scenes'

const TICK_MS = 200
const HEAD_START = 0.15

const written = PASSAGES.flatMap(({ chords }) => chords)
const written_keys = written.flatMap(({ keys, late_keys, tune }) => [
  ...keys,
  ...late_keys,
  ...tune.map(({ key }) => key)
])
const PIANO_KEYS = [...written_keys, ...QUIET_KEYS]

const conductor = createConductor(PASSAGES, Math.random)

export type Performance = ReturnType<typeof perform>

export function perform(scene: MusicScene, context: AudioContext) {
  const mixer = createMixer(context, SCENES[scene].levels)
  let is_over = false
  let ticking: ReturnType<typeof setInterval> | undefined

  preparePiano(PIANO_KEYS)
    .then(start)
    .catch((e: Error) => logger.error(e.message, e))

  function start() {
    if (is_over) return

    conductor.begin(scene, context.currentTime + HEAD_START)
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
