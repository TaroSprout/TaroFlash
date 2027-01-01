import engine from '@/sfx/engine'

export type Playing = { context: AudioContext; stop: () => void }

export function followAudio(play: (context: AudioContext) => Playing): () => void {
  let playing: Playing | undefined

  const offUnlock = engine.onUnlock(() => {
    const context = engine.context()

    if (!context || context === playing?.context) return

    playing?.stop()
    playing = play(context)
  })

  return () => {
    offUnlock()
    playing?.stop()
  }
}
