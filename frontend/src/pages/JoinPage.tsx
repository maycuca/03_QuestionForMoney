import { useState } from 'react'
import { ArrowLeft, CheckCircle2, LogIn, Smartphone } from 'lucide-react'
import { joinRoom, saveSession } from '../services/api'

interface JoinPageProps {
  initialPin?: string
  onNavigate: (path: string) => void
}

export function JoinPage({ initialPin = '', onNavigate }: JoinPageProps) {
  const [pin, setPin] = useState(initialPin.toUpperCase())
  const [displayName, setDisplayName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const cleanPin = pin.trim().toUpperCase()
    const cleanName = displayName.trim()

    if (cleanPin.length < 4) {
      setError('Ingresa el código PIN mostrado en la TV.')
      return
    }
    if (cleanName.length < 2) {
      setError('Tu apodo debe tener al menos 2 caracteres.')
      return
    }

    setSubmitting(true)
    try {
      const response = await joinRoom(cleanPin, cleanName)
      saveSession({
        pin: response.pin,
        role: response.role,
        participantId: response.participantId,
        token: response.token,
      })
      onNavigate(`/play/${response.pin}`)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo unir a la sala.'
      setError(message)
      setSubmitting(false)
    }
  }

  const hasPrefilledPin = initialPin.trim().length > 0

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-6 sm:py-10">
      <div className="pixel-panel-cyan w-full max-w-md bg-[#22104a] p-5 sm:p-7">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mb-5 inline-flex items-center gap-2 font-arcade text-xs font-bold uppercase text-[#ffd93d] hover:text-[#00f0ff]"
        >
          <ArrowLeft className="h-4 w-4" />
          Inicio
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center border-4 border-[#090315] bg-[#00f0ff] text-[#14082b]">
            <Smartphone className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-pixel text-sm text-[#00f0ff] sm:text-base">JUGADOR</h1>
            <p className="mt-1 font-arcade text-xs text-purple-200">
              {hasPrefilledPin
                ? 'Solo escribe tu apodo para entrar'
                : 'Ingresa el código de la TV'}
            </p>
          </div>
        </div>

        {hasPrefilledPin && (
          <div className="pixel-panel-green mb-5 flex items-center gap-2 bg-[#102d24] px-3.5 py-2.5 font-arcade text-xs font-bold text-[#39ff88]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            PIN {pin} detectado del QR
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="pin-input" className="mb-2 block font-arcade text-xs font-bold uppercase text-[#00f0ff]">
              Código PIN de Jugadores
            </label>
            <input
              id="pin-input"
              type="text"
              autoFocus={!hasPrefilledPin}
              value={pin}
              onChange={(e) => setPin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="K7M9P2"
              autoComplete="off"
              className="w-full border-4 border-[#090315] bg-[#14082b] px-4 py-3.5 text-center font-pixel text-xl tracking-[0.2em] text-[#ffd93d] uppercase placeholder:text-purple-800"
            />
          </div>

          <div>
            <label htmlFor="name-input" className="mb-2 block font-arcade text-xs font-bold uppercase text-[#ffd93d]">
              Tu apodo
            </label>
            <input
              id="name-input"
              type="text"
              autoFocus={hasPrefilledPin}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
              placeholder="Ej. Carlos"
              maxLength={24}
              enterKeyHint="go"
              className="w-full border-4 border-[#090315] bg-[#14082b] px-4 py-3.5 font-arcade text-lg font-bold text-white placeholder:text-purple-700"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="pixel-panel-pink bg-[#3b0c22] px-4 py-3 font-arcade text-xs font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="pixel-btn flex w-full touch-manipulation items-center justify-center gap-3 bg-[#39ff88] px-6 py-4 font-pixel text-xs text-[#14082b] disabled:opacity-60 sm:text-sm"
          >
            <LogIn className="h-5 w-5" />
            {submitting ? 'CONECTANDO...' : 'ENTRAR A LA SALA'}
          </button>
        </form>
      </div>
    </main>
  )
}
