// Sintetizador chiptune 8-bit para Preguntas Por Dinero (Web Audio API).
// Usa ondas cuadradas y triangulares estilo NES sin dependencias externas.

let audioCtx: AudioContext | null = null
let unlockRegistered = false

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null

  if (!audioCtx) {
    try {
      audioCtx = new Ctor()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Browser may require a direct user gesture
    })
  }
  return audioCtx
}

export function registerAudioUnlock(): void {
  if (typeof window === 'undefined' || unlockRegistered) return
  unlockRegistered = true
  const unlock = () => {
    getAudioContext()
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock, { passive: true })
}

export function unlockAudio(): void {
  getAudioContext()
}

interface ToneSpec {
  freq: number
  startOffset: number
  duration: number
  type?: OscillatorType
  volume?: number
  endFreq?: number
}

function playSequence(tones: ToneSpec[]): void {
  const ctx = getAudioContext()
  if (!ctx) return

  const baseTime = ctx.currentTime + 0.01
  for (const tone of tones) {
    try {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = tone.type ?? 'square'

      const start = baseTime + tone.startOffset
      const end = start + tone.duration
      const peak = tone.volume ?? 0.1

      osc.frequency.setValueAtTime(tone.freq, start)
      if (tone.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, tone.endFreq), end)
      }

      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(peak, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(end + 0.02)
    } catch {
      // Ignore audio scheduling errors
    }
  }
}

// Arpegio festivo 8-bit al iniciar partida
export function playGameStart(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 523.25, startOffset: 0, duration: 0.09, type: 'square', volume: 0.09 },
    { freq: 659.25, startOffset: 0.08, duration: 0.09, type: 'square', volume: 0.09 },
    { freq: 783.99, startOffset: 0.16, duration: 0.09, type: 'square', volume: 0.1 },
    { freq: 1046.5, startOffset: 0.24, duration: 0.24, type: 'square', volume: 0.11 },
  ])
}

// Sonido retro de bloque/pregunta revelada
export function playClueReveal(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 587.33, startOffset: 0, duration: 0.07, type: 'square', volume: 0.08 },
    { freq: 880.0, startOffset: 0.07, duration: 0.14, type: 'square', volume: 0.09 },
  ])
}

// Power-up al abrir buzzer
export function playBuzzerOpen(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 659.25, startOffset: 0, duration: 0.07, type: 'square', volume: 0.09 },
    { freq: 987.77, startOffset: 0.07, duration: 0.07, type: 'square', volume: 0.09 },
    { freq: 1318.51, startOffset: 0.14, duration: 0.14, type: 'square', volume: 0.1 },
  ])
}

// Golpe arcade al presionar el buzzer primero
export function playBuzzWon(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 440, startOffset: 0, duration: 0.1, type: 'square', volume: 0.11 },
    { freq: 880, startOffset: 0.08, duration: 0.16, type: 'square', volume: 0.12 },
  ])
}

// Tic 8-bit en los últimos 3 segundos
export function playCountdownTick(enabled: boolean, secondsLeft: number): void {
  if (!enabled) return
  const freq = secondsLeft <= 1 ? 1318.51 : 880
  playSequence([{ freq, startOffset: 0, duration: 0.06, type: 'square', volume: 0.08 }])
}

// Clásico efecto moneda 8-bit + 1-UP al acertar y ganar dinero
export function playCorrect(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 987.77, startOffset: 0, duration: 0.08, type: 'square', volume: 0.1 },
    { freq: 1318.51, startOffset: 0.08, duration: 0.24, type: 'square', volume: 0.11 },
  ])
}

// Clásico descenso 8-bit al fallar
export function playIncorrect(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 329.63, startOffset: 0, duration: 0.12, type: 'square', volume: 0.09 },
    { freq: 277.18, startOffset: 0.12, duration: 0.12, type: 'square', volume: 0.09 },
    { freq: 220.0, startOffset: 0.24, duration: 0.26, type: 'square', volume: 0.1, endFreq: 146.83 },
  ])
}

// Alarma retro de tiempo agotado
export function playTimeout(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 220, startOffset: 0, duration: 0.16, type: 'square', volume: 0.1 },
    { freq: 164.81, startOffset: 0.18, duration: 0.3, type: 'square', volume: 0.1 },
  ])
}

// Fanfarria festiva de victoria 8-bit para el podio
export function playGameFinished(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 523.25, startOffset: 0, duration: 0.1, type: 'square', volume: 0.1 },
    { freq: 659.25, startOffset: 0.1, duration: 0.1, type: 'square', volume: 0.1 },
    { freq: 783.99, startOffset: 0.2, duration: 0.1, type: 'square', volume: 0.1 },
    { freq: 1046.5, startOffset: 0.3, duration: 0.18, type: 'square', volume: 0.11 },
    { freq: 783.99, startOffset: 0.5, duration: 0.1, type: 'square', volume: 0.1 },
    { freq: 1046.5, startOffset: 0.62, duration: 0.38, type: 'square', volume: 0.12 },
  ])
}

// Blip 8-bit al activar sonido en ajustes
export function playUiToggle(enabled: boolean): void {
  if (!enabled) return
  playSequence([
    { freq: 987.77, startOffset: 0, duration: 0.06, type: 'square', volume: 0.08 },
    { freq: 1318.51, startOffset: 0.06, duration: 0.1, type: 'square', volume: 0.09 },
  ])
}
