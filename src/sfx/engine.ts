/**
 * Web Audio engine for one-shot sound effects.
 *
 * Owns the context outright so it can be closed and rebuilt on demand — the
 * only cure for an interrupted one. Decoded buffers
 * aren't bound to a context, so a rebuild costs no reloading.
 */

import { createEventHook } from '@/utils/event-hook'

type AudioContextCtor = new () => AudioContext

const RESUME_TIMEOUT_MS = 2000

let ctx: AudioContext | undefined
let unlocked = false
let announced: AudioContext | undefined

const state_changed = createEventHook()
const unlocked_event = createEventHook()

function resolveCtor(): AudioContextCtor | undefined {
  if (typeof window === 'undefined') return undefined

  const win = window as unknown as {
    AudioContext?: AudioContextCtor
    webkitAudioContext?: AudioContextCtor
  }
  return win.AudioContext ?? win.webkitAudioContext
}

// Clearing the latch on every non-running state is what lets a later recovery
// re-fire the unlock listeners and drain whatever queued up meanwhile.
function notifyState(): void {
  if (ctx?.state === 'running') {
    markUnlocked()
  } else {
    unlocked = false
  }
  state_changed.emit()
}

// Call from both paths that can reach 'running': the statechange event, and
// unlock()'s synchronous check for a fresh context born running.
function markUnlocked(): void {
  if (unlocked && announced === ctx) return

  unlocked = true
  announced = ctx
  unlocked_event.emit()
}

/**
 * Plays one silent sample to actually open audio output.
 *
 * Resuming alone leaves iOS muted — output opens only when a source starts
 * inside the gesture. Keep it synchronous, and keep
 * the try/catch: an unguarded version once rejected the resume and killed audio
 * on every platform.
 */
function primeOutput(context: AudioContext): void {
  try {
    const source = context.createBufferSource()
    source.buffer = context.createBuffer(1, 1, 22050)
    source.connect(context.destination)
    source.start(0)
  } catch {
    // Ignore — priming is an optimisation, not a requirement.
  }
}

function createContext(): AudioContext | undefined {
  const Ctor = resolveCtor()

  if (!Ctor) return undefined

  ctx = new Ctor()
  ctx.addEventListener('statechange', notifyState)
  return ctx
}

function ensureContext(): AudioContext | undefined {
  return ctx ?? createContext()
}

async function decode(url: string): Promise<AudioBuffer> {
  const context = ensureContext()

  if (!context) throw new Error('Web Audio is unavailable')

  const response = await fetch(url)
  const data = await response.arrayBuffer()
  return context.decodeAudioData(data)
}

/**
 * Plays a decoded buffer once, resolving when it finishes.
 *
 * The fallback timer is load-bearing: a context that suspends mid-play never
 * fires `onended`, so without it the promise would hang.
 */
async function play(buffer: AudioBuffer, volume: number): Promise<void> {
  const running = await resume()

  if (!running) return

  const context = ctx

  if (!context) return

  const source = context.createBufferSource()
  source.buffer = buffer
  const gain = context.createGain()
  gain.gain.value = volume
  source.connect(gain).connect(context.destination)

  return new Promise((resolve) => {
    let settled = false
    const settle = () => {
      if (settled) return

      settled = true
      clearTimeout(timer)
      source.disconnect()
      gain.disconnect()
      resolve()
    }

    source.onended = settle
    const fallbackMs = Math.ceil((buffer.duration || 1) * 1000) + 500
    const timer = setTimeout(settle, fallbackMs)

    source.start()
  })
}

/**
 * Wakes a suspended context, reporting whether it actually ended up running.
 *
 * Gates playback only. Repairing a context that won't wake is `unlock`'s job.
 */
async function resume(): Promise<boolean> {
  const context = ensureContext()

  if (!context) return false
  if (context.state === 'running') return true

  try {
    let id: ReturnType<typeof setTimeout>
    await Promise.race([
      context.resume().finally(() => clearTimeout(id)),
      new Promise<never>((_, reject) => {
        id = setTimeout(() => reject(new Error('timeout')), RESUME_TIMEOUT_MS)
      })
    ])
  } catch {
    return false
  }

  return (context.state as AudioContextState) === 'running'
}

/**
 * Reopens audio, from inside a user gesture.
 *
 * Never introduce an await before the rebuild — work after one falls outside
 * the gesture and stops counting.
 *
 * @param force - Rebuild even when the context claims to be running, for
 *   callers that know its own account of itself can't be trusted.
 */
function unlock(force = false): void {
  const current = ensureContext()

  if (!current) return

  if (current.state === 'running' && !force) {
    markUnlocked()
    return
  }

  // A context born outside a gesture can never be revived, so discard it.
  current.removeEventListener('statechange', notifyState)
  void current.close()

  const fresh = createContext()

  if (!fresh) return

  primeOutput(fresh)
  void fresh.resume()
  if (fresh.state === 'running') markUnlocked()
}

function onStateChange(cb: () => void): () => void {
  return state_changed.on(cb)
}

function isUnlocked(): boolean {
  return unlocked
}

function onUnlock(cb: () => void): () => void {
  const unsubscribe = unlocked_event.on(cb)
  if (unlocked) cb()

  return unsubscribe
}

function context(): AudioContext | undefined {
  return ctx
}

function state(): AudioContextState | undefined {
  return ctx?.state
}

export default {
  decode,
  play,
  resume,
  unlock,
  onStateChange,
  onUnlock,
  isUnlocked,
  context,
  state
}
