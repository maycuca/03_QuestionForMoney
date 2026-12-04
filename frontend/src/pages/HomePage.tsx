import { useEffect, useState } from 'react'
import { Clock, Coins, Play, RotateCcw, Settings, Sparkles, Users, Volume2, VolumeX } from 'lucide-react'
import { SettingsModal } from '../components/SettingsModal'
import {
  clearLastHostSession,
  createRoom,
  getRoomSnapshot,
  getSettings,
  loadLastHostSession,
  saveSession,
  updateSettings,
} from '../services/api'
import type { GameSettings } from '../types/game'

interface HomePageProps {
  onNavigate: (path: string) => void
}

const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: 10,
  answerTimeSeconds: 10,
  soundEnabled: true,
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS)
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsError, setSettingsError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)
  const [recoverableHostPin, setRecoverableHostPin] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    getSettings()
      .then((data) => {
        if (mounted) {
          setSettings(data)
          setSettingsLoaded(true)
        }
      })
      .catch(() => {
        if (mounted) {
          setSettingsLoaded(true)
        }
      })

    const savedHost = loadLastHostSession()
    if (savedHost) {
      getRoomSnapshot(savedHost.pin, savedHost.token)
        .then((snap) => {
          if (!mounted) return
          if (snap.status !== 'FINISHED') {
            setRecoverableHostPin(savedHost.pin)
          } else {
            clearLastHostSession()
          }
        })
        .catch(() => {
          clearLastHostSession()
        })
    }

    return () => {
      mounted = false
    }
  }, [])

  const handleStart = async () => {
    setStartError(null)
    setStarting(true)
    try {
      const response = await createRoom()
      saveSession({
        pin: response.pin,
        role: response.role,
        participantId: response.participantId,
        token: response.token,
      })
      onNavigate(`/tv/${response.pin}`)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo iniciar la sala.'
      setStartError(message)
      setStarting(false)
    }
  }

  const handleSaveSettings = async (nextSettings: GameSettings) => {
    setSettingsError(null)
    setSavingSettings(true)
    try {
      const updated = await updateSettings(nextSettings)
      setSettings(updated)
      setIsSettingsOpen(false)
      setSavedNotice(true)
      window.setTimeout(() => setSavedNotice(false), 3000)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudieron guardar los ajustes.'
      setSettingsError(message)
    } finally {
      setSavingSettings(false)
    }
  }

  return (
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-between overflow-hidden px-4 py-6 sm:px-10 sm:py-10">
      {/* Confeti / estrellas pixeladas decorativas de fiesta */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="animate-pixel-float absolute top-[14%] left-[8%] h-4 w-4 bg-[#ffd93d] shadow-[4px_4px_0px_#090315]" />
        <span className="animate-pixel-float absolute top-[22%] right-[10%] h-5 w-5 bg-[#ff2e93] shadow-[4px_4px_0px_#090315]" />
        <span className="animate-pixel-float absolute bottom-[22%] left-[12%] h-4 w-4 bg-[#00f0ff] shadow-[4px_4px_0px_#090315]" />
        <span className="animate-pixel-float absolute bottom-[18%] right-[14%] h-4 w-4 bg-[#39ff88] shadow-[4px_4px_0px_#090315]" />
        <span className="animate-pixel-blink absolute top-[38%] left-[5%] h-3 w-3 bg-[#39ff88]" />
        <span className="animate-pixel-blink absolute top-[42%] right-[6%] h-3 w-3 bg-[#ffd93d]" />
      </div>

      {/* Barra superior HUD 8-bit */}
      <header className="relative z-10 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="pixel-panel inline-flex items-center gap-2 bg-[#22104a] px-4 py-2 font-arcade text-xs font-bold uppercase text-[#ffd93d] sm:text-sm">
          <Sparkles className="h-4 w-4 text-[#ff2e93]" />
          TV SHOW · 8-BIT EDITION
        </div>

        <div className="pixel-panel flex flex-wrap items-center gap-3 bg-[#22104a] px-4 py-2 font-arcade text-xs font-bold text-white sm:gap-4 sm:text-sm">
          <span className="inline-flex items-center gap-1.5 text-[#00f0ff]">
            <Users className="h-4 w-4" />
            {settingsLoaded ? `Hasta ${settings.maxPlayers} jugadores` : '...'}
          </span>
          <span className="text-[#ff2e93]">|</span>
          <span className="inline-flex items-center gap-1.5 text-[#ffd93d]">
            <Clock className="h-4 w-4" />
            {settingsLoaded ? `${settings.answerTimeSeconds}s por respuesta` : '...'}
          </span>
          <span className="text-[#ff2e93]">|</span>
          <span className="inline-flex items-center gap-1.5 text-[#39ff88]">
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
            {settingsLoaded ? (settings.soundEnabled ? 'Sonido ON' : 'Silenciado') : '...'}
          </span>
        </div>
      </header>

      {/* Bloque central protagonista arcade para TV */}
      <section className="relative z-10 my-auto flex w-full max-w-5xl flex-col items-center py-8 text-center">
        <div className="animate-pixel-float mb-5 inline-flex items-center gap-2 border-4 border-[#090315] bg-[#ff2e93] px-5 py-2 font-arcade text-xs font-bold uppercase tracking-widest text-white shadow-[5px_5px_0px_#090315] sm:text-base">
          <Coins className="h-5 w-5 text-[#ffd93d]" />
          ¡FIESTA DE TRIVIA EN VIVO!
          <Coins className="h-5 w-5 text-[#ffd93d]" />
        </div>

        <h1 className="font-pixel pixel-shadow-lg text-3xl leading-[1.35] text-[#ffd93d] sm:text-5xl lg:text-6xl">
          PREGUNTAS{' '}
          <span className="mt-2 block text-[#00f0ff]">POR DINERO</span>
        </h1>

        <p className="animate-pixel-blink mt-6 font-arcade text-sm font-bold uppercase tracking-widest text-[#39ff88] sm:text-lg">
          ★ PRESIONA COMENZAR PARA ABRIR EL LOBBY ★
        </p>

        {/* Dos botones protagonistas estilo arcade 8-bit */}
        <div className="mt-10 grid w-full max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2">
          <button
            type="button"
            autoFocus
            disabled={starting}
            onClick={handleStart}
            className="pixel-btn group flex items-center justify-center gap-4 bg-[#ffd93d] px-7 py-6 font-pixel text-lg text-[#14082b] disabled:opacity-60 sm:py-7 sm:text-2xl"
          >
            <Play className="h-7 w-7 fill-[#14082b]" />
            {starting ? 'CREANDO...' : 'Comenzar'}
          </button>

          <button
            type="button"
            disabled={starting}
            onClick={() => {
              setSettingsError(null)
              setIsSettingsOpen(true)
            }}
            className="pixel-btn group flex items-center justify-center gap-4 bg-[#ff2e93] px-7 py-6 font-pixel text-lg text-white disabled:opacity-60 sm:py-7 sm:text-2xl"
          >
            <Settings className="h-7 w-7 text-[#ffd93d] transition-transform group-hover:rotate-90" />
            Ajustes
          </button>
        </div>

        {recoverableHostPin && (
          <button
            type="button"
            onClick={() => onNavigate(`/host/${recoverableHostPin}`)}
            className="pixel-btn mt-7 inline-flex items-center gap-2.5 bg-[#39ff88] px-6 py-3.5 font-arcade text-sm font-bold uppercase text-[#14082b] sm:text-base"
          >
            <RotateCcw className="h-5 w-5" />
            Retomar partida activa como Presentador (Sala {recoverableHostPin})
          </button>
        )}

        {savedNotice && (
          <div
            role="status"
            className="pixel-panel-green mt-6 bg-[#102d24] px-5 py-3 font-arcade text-sm font-bold text-[#39ff88]"
          >
            ¡Ajustes guardados! {settings.maxPlayers} jugadores · {settings.answerTimeSeconds}s ·{' '}
            {settings.soundEnabled ? 'Sonido ON' : 'Silenciado'}
          </div>
        )}

        {startError && (
          <div
            role="alert"
            className="pixel-panel-pink mt-6 bg-[#3b0c22] px-5 py-3 font-arcade text-sm font-bold text-rose-200"
          >
            {startError}
          </div>
        )}
      </section>

      <div className="h-4" aria-hidden="true" />

      <SettingsModal
        isOpen={isSettingsOpen}
        initialSettings={settings}
        saving={savingSettings}
        error={settingsError}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </main>
  )
}
