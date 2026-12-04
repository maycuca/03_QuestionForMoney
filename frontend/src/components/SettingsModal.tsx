import { useEffect, useState } from 'react'
import { Clock, Minus, Plus, Settings, Users, Volume2, VolumeX, X } from 'lucide-react'
import type { GameSettings } from '../types/game'
import { playUiToggle, unlockAudio } from '../utils/sound'

interface SettingsModalProps {
  isOpen: boolean
  initialSettings: GameSettings
  saving: boolean
  error: string | null
  onClose: () => void
  onSave: (settings: GameSettings) => Promise<void>
}

const MIN_PLAYERS = 2
const MAX_PLAYERS = 20
const ALLOWED_TIMES = [5, 10, 15] as const

export function SettingsModal({
  isOpen,
  initialSettings,
  saving,
  error,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [maxPlayers, setMaxPlayers] = useState(initialSettings.maxPlayers)
  const [answerTimeSeconds, setAnswerTimeSeconds] = useState(initialSettings.answerTimeSeconds)
  const [soundEnabled, setSoundEnabled] = useState(initialSettings.soundEnabled)

  useEffect(() => {
    setMaxPlayers(initialSettings.maxPlayers)
    setAnswerTimeSeconds(
      ALLOWED_TIMES.includes(initialSettings.answerTimeSeconds as (typeof ALLOWED_TIMES)[number])
        ? initialSettings.answerTimeSeconds
        : 10
    )
    setSoundEnabled(initialSettings.soundEnabled)
  }, [initialSettings, isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, saving, onClose])

  if (!isOpen) return null

  const handleToggleSound = () => {
    const next = !soundEnabled
    setSoundEnabled(next)
    if (next) {
      unlockAudio()
      playUiToggle(true)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onSave({ maxPlayers, answerTimeSeconds, soundEnabled })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090315]/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="pixel-panel-gold max-h-[92dvh] w-full max-w-2xl overflow-y-auto bg-[#22104a] p-5 sm:p-8">
        <div className="flex items-center justify-between border-b-4 border-[#090315] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center border-4 border-[#090315] bg-[#ff2e93] text-[#ffd93d]">
              <Settings className="h-6 w-6" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="font-pixel text-base text-[#ffd93d] sm:text-xl">
                AJUSTES
              </h2>
              <p className="mt-1 font-arcade text-xs text-[#00f0ff]">
                CONFIGURACIÓN GUARDADA EN SQLITE
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar ajustes"
            className="pixel-btn bg-[#331a6d] p-2 text-white disabled:opacity-50"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Ajuste 1: Número de jugadores */}
          <div className="pixel-panel bg-[#14082b] p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Users className="h-7 w-7 shrink-0 text-[#00f0ff]" />
                <div>
                  <label htmlFor="max-players-value" className="block font-arcade text-base font-bold text-white sm:text-lg">
                    Número de jugadores
                  </label>
                  <p className="text-xs font-semibold text-purple-200/80">
                    Cupo máximo por sala ({MIN_PLAYERS} a {MAX_PLAYERS})
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label="Disminuir número de jugadores"
                  onClick={() => setMaxPlayers((v) => Math.max(MIN_PLAYERS, v - 1))}
                  disabled={maxPlayers <= MIN_PLAYERS || saving}
                  className="pixel-btn flex h-12 w-12 items-center justify-center bg-[#331a6d] text-white disabled:opacity-40"
                >
                  <Minus className="h-5 w-5" />
                </button>

                <output
                  id="max-players-value"
                  data-testid="max-players-value"
                  className="min-w-14 text-center font-pixel text-2xl text-[#ffd93d] tabular-nums"
                >
                  {maxPlayers}
                </output>

                <button
                  type="button"
                  aria-label="Aumentar número de jugadores"
                  onClick={() => setMaxPlayers((v) => Math.min(MAX_PLAYERS, v + 1))}
                  disabled={maxPlayers >= MAX_PLAYERS || saving}
                  className="pixel-btn flex h-12 w-12 items-center justify-center bg-[#331a6d] text-white disabled:opacity-40"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Ajuste 2: Tiempo de respuesta (5s, 10s, 15s) */}
          <div className="pixel-panel bg-[#14082b] p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Clock className="h-7 w-7 shrink-0 text-[#ffd93d]" />
              <div>
                <p className="font-arcade text-base font-bold text-white sm:text-lg">Tiempo de respuesta</p>
                <p className="text-xs font-semibold text-purple-200/80">
                  3 opciones disponibles tras presionar el buzzer
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3" role="radiogroup" aria-label="Tiempo de respuesta">
              {ALLOWED_TIMES.map((sec) => {
                const selected = answerTimeSeconds === sec
                return (
                  <button
                    key={sec}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={saving}
                    onClick={() => setAnswerTimeSeconds(sec)}
                    className={`pixel-btn py-3.5 font-pixel text-base tabular-nums sm:text-lg ${
                      selected ? 'bg-[#ffd93d] text-[#14082b]' : 'bg-[#331a6d] text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                )
              })}
            </div>
          </div>

          {/* Ajuste 3: Efectos de sonido */}
          <div className="pixel-panel bg-[#14082b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {soundEnabled ? (
                  <Volume2 className="h-7 w-7 shrink-0 text-[#39ff88]" />
                ) : (
                  <VolumeX className="h-7 w-7 shrink-0 text-slate-400" />
                )}
                <div>
                  <p className="font-arcade text-base font-bold text-white sm:text-lg">Efectos de sonido</p>
                  <p className="text-xs font-semibold text-purple-200/80">
                    Sonidos 8-bit: buzzer, moneda, reloj y podio
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Efectos de sonido"
                disabled={saving}
                onClick={handleToggleSound}
                className={`pixel-btn min-w-24 px-4 py-2.5 font-pixel text-xs ${
                  soundEnabled ? 'bg-[#39ff88] text-[#14082b]' : 'bg-slate-700 text-slate-200'
                }`}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {error && (
            <div className="pixel-panel-pink bg-[#3b0c22] px-4 py-3 font-arcade text-sm font-bold text-rose-200">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="pixel-btn bg-[#331a6d] px-6 py-3.5 font-arcade text-base font-bold text-white disabled:opacity-50"
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={saving}
              className="pixel-btn bg-[#ffd93d] px-8 py-3.5 font-pixel text-sm text-[#14082b] disabled:opacity-60"
            >
              {saving ? 'GUARDANDO...' : 'Guardar ajustes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
