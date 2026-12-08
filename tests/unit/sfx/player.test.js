import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

vi.unmock('@/sfx/bus')

// Bus defaults mirror BUS_DEFAULTS in config.ts (5 → 1.0× multiplier).
const BUS_DEFAULTS = { interface: 5, hover: 5 }

// engine.play() is now async and returns Promise<void>.
const engineMock = {
  resume: vi.fn().mockResolvedValue(true),
  play: vi.fn().mockResolvedValue(undefined),
  decode: vi.fn(),
  onStateChange: vi.fn(() => () => {}),
  onUnlock: vi.fn(),
  isUnlocked: vi.fn().mockReturnValue(true),
  state: vi.fn(() => 'running')
}

vi.mock('@/sfx/engine', () => ({ default: engineMock }))

vi.mock('@/utils/debounce', () => ({
  debounce: (fn) => Promise.resolve(fn())
}))

const { default: audio_player } = await import('@/sfx/player')

function loadSound(key, { volume = 0.5, duration = 0.2, default_bus = 'interface' } = {}) {
  const buffer = { duration }
  audio_player.loaded_sounds.set(key, { buffer, base_volume: volume, default_bus })
  return buffer
}

describe('audio_player.play', () => {
  beforeEach(() => {
    engineMock.resume.mockReset().mockResolvedValue(true)
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { ...BUS_DEFAULTS }
    vi.useRealTimers()
  })

  test('plays through the engine when the context is running', async () => {
    loadSound('click_04')

    await audio_player.play('click_04')

    expect(engineMock.play).toHaveBeenCalledTimes(1)
  })

  test('resolves when engine.play resolves', async () => {
    loadSound('click_04')

    await expect(audio_player.play('click_04')).resolves.toBeUndefined()
  })

  test('awaits engine.play — does not resolve until engine.play resolves', async () => {
    loadSound('click_04')
    let outer_resolve
    engineMock.play.mockReturnValueOnce(new Promise((r) => (outer_resolve = r)))

    let settled = false
    const promise = audio_player.play('click_04').then(() => {
      settled = true
    })

    // engine.play has not resolved yet
    await Promise.resolve()
    expect(settled).toBe(false)

    outer_resolve()
    await promise
    expect(settled).toBe(true)
  })

  test('enqueues when the audio system is not yet unlocked', async () => {
    engineMock.isUnlocked.mockReturnValue(false)
    loadSound('click_04')

    await audio_player.play('click_04')

    expect(engineMock.play).not.toHaveBeenCalled()
    expect(audio_player.queued_sound).toEqual({ key: 'click_04', options: {} })
  })

  test('throws when the sound is not loaded', async () => {
    await expect(audio_player.play('missing_sound')).rejects.toThrow(
      'Sound "missing_sound" not loaded.'
    )
  })

  test('falls back to the loaded volume, scaled by the bus multiplier', async () => {
    const buffer = loadSound('click_04', { volume: 0.3 })

    await audio_player.play('click_04')

    // Default interface setting is 5; multiplier = 5/5 = 1.0, so volume is unchanged
    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.3, 1)
  })

  test('skips engine.play when the resolved bus is muted to 0 — hover bus', async () => {
    audio_player.volume_settings = { ...BUS_DEFAULTS, hover: 0 }
    loadSound('tap_05', { volume: 0.1, default_bus: 'hover' })

    await audio_player.play('tap_05', { bus: 'hover' })

    expect(engineMock.play).not.toHaveBeenCalled()
  })

  test('skips engine.play for any bus muted to 0 — interface bus', async () => {
    audio_player.volume_settings = { ...BUS_DEFAULTS, interface: 0 }
    loadSound('select', { volume: 0.3, default_bus: 'interface' })

    await audio_player.play('select')

    expect(engineMock.play).not.toHaveBeenCalled()
  })

  test('plays with volume = base_volume × (bus_setting / 5) for non-zero bus', async () => {
    audio_player.volume_settings = { ...BUS_DEFAULTS, hover: 2 }
    const buffer = loadSound('type_01', { volume: 0.4, default_bus: 'hover' })

    await audio_player.play('type_01', { bus: 'hover' })

    // multiplier = 2/5 = 0.4; resolved volume = 0.4 × 0.4 = 0.16
    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.4 * (2 / 5), 1)
  })
})

describe('audio_player — pitch jitter', () => {
  beforeEach(() => {
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.volume_settings = { ...BUS_DEFAULTS }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function rateFor(random, pitch_jitter) {
    vi.spyOn(Math, 'random').mockReturnValue(random)
    loadSound('tap_05')

    return audio_player
      .play('tap_05', { pitch_jitter })
      .then(() => engineMock.play.mock.calls[0][2])
  }

  test('plays at the natural rate when the role sets no jitter', async () => {
    vi.spyOn(Math, 'random')
    loadSound('tap_05')

    await audio_player.play('tap_05')

    expect(engineMock.play.mock.calls[0][2]).toBe(1)
    expect(Math.random).not.toHaveBeenCalled()
  })

  test('drops the rate by the full jitter at the bottom of the range', async () => {
    expect(await rateFor(0, 0.06)).toBeCloseTo(0.94)
  })

  test('raises the rate by the full jitter at the top of the range', async () => {
    expect(await rateFor(1, 0.06)).toBeCloseTo(1.06)
  })

  test('stays at the natural rate in the middle of the range', async () => {
    expect(await rateFor(0.5, 0.06)).toBeCloseTo(1)
  })

  test('rolls a fresh rate on every play', async () => {
    loadSound('tap_05')
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(1)

    await audio_player.play('tap_05', { pitch_jitter: 0.1 })
    await audio_player.play('tap_05', { pitch_jitter: 0.1 })

    const rates = engineMock.play.mock.calls.map((call) => call[2])
    expect(rates[0]).toBeCloseTo(0.9)
    expect(rates[1]).toBeCloseTo(1.1)
  })
})

describe('audio_player — bus resolution', () => {
  beforeEach(() => {
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { ...BUS_DEFAULTS }
    vi.useRealTimers()
  })

  test('default setting (5) yields 1.0× multiplier — interface bus passes sound volume unchanged', async () => {
    // base_volume = 0.4; default interface = 5; multiplier = 5/5 = 1.0
    const buffer = loadSound('select', { volume: 0.4 })

    await audio_player.play('select')

    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.4, 1)
  })

  test('type_01 (default_bus hover) routes to the hover bus setting when no options.bus is given', async () => {
    // hover = 5 → multiplier = 1.0
    const buffer = loadSound('type_01', { volume: 0.2, default_bus: 'hover' })

    await audio_player.play('type_01')

    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.2, 1)
  })

  test("options.bus overrides the sound's own default_bus", async () => {
    // Override interface to 10; multiplier = 10/5 = 2.0
    audio_player.setVolumeConfig({ interface: 10, hover: 5 })
    const buffer = loadSound('select', { volume: 0.3, default_bus: 'interface' })

    await audio_player.play('select', { bus: 'interface' })

    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.6, 1)
  })

  test('a sound with default_bus hover ignores the interface setting', async () => {
    // interface = 10 (2×), hover = 5 (1×) — type_01 must use hover
    audio_player.setVolumeConfig({ interface: 10, hover: 5 })
    const buffer = loadSound('type_01', { volume: 0.2, default_bus: 'hover' })

    await audio_player.play('type_01')

    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.2, 1)
  })
})

describe('audio_player.setVolumeConfig', () => {
  beforeEach(() => {
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { ...BUS_DEFAULTS }
    vi.useRealTimers()
  })

  test('wires through: interface=10 doubles select volume', async () => {
    audio_player.setVolumeConfig({ interface: 10, hover: 5 })
    const buffer = loadSound('select', { volume: 0.3 })

    await audio_player.play('select')

    // multiplier = 10/5 = 2.0
    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.6, 1)
  })
})

describe('audio_player.previewVolumeConfig / resetSettings', () => {
  beforeEach(() => {
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { ...BUS_DEFAULTS }
    audio_player.committed_volume_settings = { ...BUS_DEFAULTS }
    vi.useRealTimers()
  })

  test('setVolumeConfig sets both volume_settings and committed_volume_settings', () => {
    const cfg = { interface: 7, hover: 2 }
    audio_player.setVolumeConfig(cfg)
    expect(audio_player.volume_settings).toEqual(cfg)
    expect(audio_player.committed_volume_settings).toEqual(cfg)
  })

  test('previewVolumeConfig sets volume_settings but leaves committed_volume_settings untouched', () => {
    const committed = { interface: 5, hover: 5 }
    audio_player.setVolumeConfig(committed)
    audio_player.previewVolumeConfig({ interface: 2, hover: 2 })
    expect(audio_player.volume_settings).toEqual({ interface: 2, hover: 2 })
    expect(audio_player.committed_volume_settings).toEqual(committed)
  })

  test('commit→preview→reset restores the committed value, not the preview', () => {
    const committed = { interface: 3, hover: 3 }
    audio_player.setVolumeConfig(committed)
    audio_player.previewVolumeConfig({ interface: 9, hover: 9 })
    audio_player.resetSettings()
    expect(audio_player.volume_settings).toEqual(committed)
  })

  test('resetSettings uses committed baseline for volume multiplier after preview', async () => {
    // commit interface=2 → multiplier 2/5=0.4; preview interface=10 → 2.0; reset → back to 0.4
    audio_player.setVolumeConfig({ interface: 2, hover: 5 })
    audio_player.previewVolumeConfig({ interface: 10, hover: 5 })
    audio_player.resetSettings()

    const buffer = loadSound('select', { volume: 0.5 })
    await audio_player.play('select')
    // multiplier = 2/5 = 0.4; volume = 0.5 * 0.4 = 0.2
    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.2, 1)
  })

  test('previewVolumeConfig stores a copy — mutating the caller object does not change player state', () => {
    const cfg = { interface: 5, hover: 5 }
    audio_player.previewVolumeConfig(cfg)
    cfg.interface = 99
    expect(audio_player.volume_settings.interface).toBe(5)
  })

  test('setVolumeConfig stores a copy — mutating the caller object does not change committed baseline', () => {
    const cfg = { interface: 5, hover: 5 }
    audio_player.setVolumeConfig(cfg)
    cfg.interface = 99
    expect(audio_player.committed_volume_settings.interface).toBe(5)
  })

  test('volume multiplier uses live volume_settings (previewed value) during preview', async () => {
    audio_player.setVolumeConfig({ interface: 5, hover: 5 })
    audio_player.previewVolumeConfig({ interface: 10, hover: 5 })

    const buffer = loadSound('select', { volume: 0.5 })
    await audio_player.play('select')
    // multiplier = 10/5 = 2.0; volume = 0.5 * 2.0 = 1.0
    expect(engineMock.play).toHaveBeenCalledWith(buffer, 1.0, 1)
  })

  test('volume_settings and committed_volume_settings default to BUS_DEFAULTS, not hardcoded literals', async () => {
    // Verify the bus keys match BUS_DEFAULTS — if a new bus is added to config the player
    // picks it up automatically because it spreads BUS_DEFAULTS rather than inlining values
    const { BUS_DEFAULTS: defaults } = await import('@/sfx/config')
    const expected_keys = Object.keys(defaults).sort()
    audio_player.setVolumeConfig({ ...defaults })
    audio_player.resetSettings()
    expect(Object.keys(audio_player.volume_settings).sort()).toEqual(expected_keys)
    expect(Object.keys(audio_player.committed_volume_settings).sort()).toEqual(expected_keys)
    expect(audio_player.volume_settings).toEqual(defaults)
    expect(audio_player.committed_volume_settings).toEqual(defaults)
  })
})

describe('audio_player — preview_bus routes a drag onto the bus the slider sets', () => {
  beforeEach(() => {
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { interface: 10, hover: 2 }
  })

  test('an explicit options.bus is heard on that bus even when the sound defaults elsewhere', async () => {
    // gesture.tick's own default_bus is interface, but the audio-settings slider
    // passes { bus: 'hover' } via preview_bus so the drag is heard on the hover
    // dial it's actually moving.
    const buffer = loadSound('tap_05', { volume: 0.5, default_bus: 'interface' })

    await audio_player.play('tap_05', { bus: 'hover' })

    // multiplier = hover(2)/5 = 0.4
    expect(engineMock.play).toHaveBeenCalledWith(buffer, 0.5 * 0.4, 1)
  })
})

describe('audio_player._enqueue timeout', () => {
  beforeEach(() => {
    engineMock.isUnlocked.mockReturnValue(false)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { ...BUS_DEFAULTS }
  })

  test('queued sound is cleared after QUEUE_TIMEOUT when not consumed', async () => {
    vi.useFakeTimers()
    loadSound('click_04')

    await audio_player.play('click_04')
    expect(audio_player.queued_sound).toBeDefined()

    await vi.advanceTimersByTimeAsync(20)

    expect(audio_player.queued_sound).toBeUndefined()
    vi.useRealTimers()
  })
})

describe('audio_player._onUnlock', () => {
  beforeEach(() => {
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    engineMock.onUnlock.mockClear()
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { ...BUS_DEFAULTS }
    vi.useRealTimers()
  })

  test('plays queued sound by calling _play directly — engine.play fires synchronously', () => {
    // _onUnlock calls this._play() (not this.play()), bypassing the 10ms debounce.
    // _play() itself has no awaits before calling engine.play(), so engine.play fires
    // within the same synchronous call stack as _onUnlock().
    loadSound('click_04')
    audio_player.queued_sound = { key: 'click_04', options: {} }

    audio_player._onUnlock()

    expect(audio_player.queued_sound).toBeUndefined()
    expect(engineMock.play).toHaveBeenCalledTimes(1)
  })

  test('does not play when there is no queued sound', () => {
    audio_player.queued_sound = undefined
    audio_player._onUnlock()
    expect(engineMock.play).not.toHaveBeenCalled()
  })
})

describe('audio_player.setup', () => {
  beforeEach(() => {
    engineMock.decode.mockReset()
    engineMock.onUnlock.mockClear()
    audio_player.loaded_sounds.clear()
    audio_player.initialized = false
  })

  test('setup is idempotent — calling it twice does not double-load sounds', async () => {
    const fakeBuffer = { duration: 0.5 }
    engineMock.decode.mockResolvedValue(fakeBuffer)

    await audio_player.setup()
    const count_after_first = audio_player.loaded_sounds.size

    audio_player.initialized = true
    await audio_player.setup()

    expect(audio_player.loaded_sounds.size).toBe(count_after_first)
  })

  test('setup loads sounds from SOUNDS into loaded_sounds', async () => {
    const fakeBuffer = { duration: 0.5 }
    engineMock.decode.mockResolvedValue(fakeBuffer)

    await audio_player.setup()

    expect(audio_player.loaded_sounds.size).toBeGreaterThan(0)
    expect(audio_player.loaded_sounds.has('select')).toBe(true)
  })

  test('setup registers the unlock callback via engine.onUnlock', async () => {
    const fakeBuffer = { duration: 0.5 }
    engineMock.decode.mockResolvedValue(fakeBuffer)

    await audio_player.setup()

    expect(engineMock.onUnlock).toHaveBeenCalledTimes(1)
  })

  test('_loadSound wraps decode rejection with a descriptive error', async () => {
    engineMock.decode.mockRejectedValue(new Error('network error'))

    await expect(audio_player.setup()).rejects.toThrow('Failed to load audio')
  })

  test('_loadSound throws descriptive error when audio file is not in the glob', async () => {
    // Temporarily add a key with an extension not captured by the glob (flac is excluded)
    // so that AUDIO_FILES[path] is undefined, triggering the new early-throw guard.
    const { SOUNDS } = await import('@/sfx/config')
    const test_key = '__test_missing_audio__'
    SOUNDS[test_key] = { ext: 'flac' }

    try {
      await audio_player['_loadSound'](test_key)
      expect.fail('expected _loadSound to throw')
    } catch (e) {
      expect(e.message).toMatch(/Audio file not found for "__test_missing_audio__"/)
      expect(e.message).toContain('/src/assets/audio/__test_missing_audio__.flac')
      // engine.decode must NOT be called with undefined
      expect(engineMock.decode).not.toHaveBeenCalledWith(undefined)
    } finally {
      delete SOUNDS[test_key]
    }
  })
})

describe('gesture.tick end to end at zero interface volume', () => {
  beforeEach(() => {
    engineMock.resume.mockReset().mockResolvedValue(true)
    engineMock.play.mockReset().mockResolvedValue(undefined)
    engineMock.isUnlocked.mockReturnValue(true)
    audio_player.loaded_sounds.clear()
    audio_player.queued_sound = undefined
    audio_player.volume_settings = { interface: 0, hover: 5 }
  })

  test('the review-inbox tick goes fully silent — the player bails before waking the audio context', async () => {
    const { emitSfx } = await import('@/sfx/bus')
    loadSound('tap_05', { volume: 0.1, default_bus: 'interface' })

    await emitSfx('gesture.tick')

    // volume resolves to base_volume(0.1) × (interface(0)/5) = 0 → the player
    // bails before calling engine.play, so the context is never woken.
    expect(engineMock.play).not.toHaveBeenCalled()
    expect(engineMock.resume).not.toHaveBeenCalled()
  })
})
