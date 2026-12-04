import { useState } from 'react'
import { ArrowLeft, CheckCircle2, LogIn, Mic, RotateCcw } from 'lucide-react'
import { joinHost, loadLastHostSession, saveSession } from '../services/api'

interface HostJoinPageProps {
  initialCode?: string
  onNavigate: (path: string) => void
}

export function HostJoinPage({ initialCode = '', onNavigate }: HostJoinPageProps) {
  const savedHost = loadLastHostSession()
  const normalizedInitial = initialCode.trim().toUpperCase()
  const matchingSaved =
    savedHost &&
    savedHost.hostPin &&
    (!normalizedInitial || savedHost.hostPin.toUpperCase() === normalizedInitial)
      ? savedHost
      : null

  const [hostCode, setHostCode] = useState(normalizedInitial || matchingSaved?.hostPin || '')
  const [displayName, setDisplayName] = useState(matchingSaved?.displayName ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasPrefilledCode = normalizedInitial.length > 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const cleanCode = hostCode.trim().toUpperCase()
    const cleanName = displayName.trim()

    if (cleanCode.length < 4) {
      setError('Ingresa el código de Presentador mostrado en la TV.')
      return
    }
    if (cleanName.length < 2) {
      setError('Tu nombre debe tener al menos 2 caracteres.')
      return
    }

    setSubmitting(true)
    try {
      const reconnectToken =
        savedHost && savedHost.hostPin?.toUpperCase() === cleanCode ? savedHost.token : null
      const response = await joinHost(cleanCode, cleanName, reconnectToken)
      saveSession(
        {
          pin: response.pin,
          role: response.role,
          participantId: response.participantId,
          token: response.token,
        },
        { hostPin: response.hostPin, displayName: cleanName }
      )
      onNavigate(`/host/${response.pin}`)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo conectar como presentador.'
      setError(message)
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-6 sm:py-10">
      <div className="pixel-panel-gold w-full max-w-md bg-[#22104a] p-5 sm:p-7">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mb-5 inline-flex items-center gap-2 font-arcade text-xs font-bold uppercase text-[#00f0ff] hover:text-[#ffd93d]"
        >
          <ArrowLeft className="h-4 w-4" />
          Inicio
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center border-4 border-[#090315] bg-[#ffd93d] text-[#14082b]">
            <Mic className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-pixel text-sm text-[#ffd93d] sm:text-base">PRESENTADOR</h1>
            <p className="mt-1 font-arcade text-xs text-purple-200">
              {hasPrefilledCode
                ? 'Escribe tu nombre para tomar el control'
                : 'Ingresa el código de Presentador'}
            </p>
          </div>
        </div>

        {matchingSaved && (
          <button
            type="button"
            onClick={() => onNavigate(`/host/${matchingSaved.pin}`)}
            className="pixel-btn mb-5 flex w-full items-center justify-center gap-2 bg-[#39ff88] px-4 py-3 font-arcade text-xs font-bold uppercase text-[#14082b]"
          >
            <RotateCcw className="h-4 w-4" />
            Reconectar a tu sala ({matchingSaved.pin})
          </button>
        )}

        {hasPrefilledCode && (
          <div className="pixel-panel-green mb-5 flex items-center gap-2 bg-[#102d24] px-3.5 py-2.5 font-arcade text-xs font-bold text-[#39ff88]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Código {hostCode} detectado del QR
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="host-code-input" className="mb-2 block font-arcade text-xs font-bold uppercase text-[#ffd93d]">
              Código de Presentador
            </label>
            <input
              id="host-code-input"
              type="text"
              autoFocus={!hasPrefilledCode}
              value={hostCode}
              onChange={(e) => setHostCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="H4K9P2"
              autoComplete="off"
              className="w-full border-4 border-[#090315] bg-[#14082b] px-4 py-3.5 text-center font-pixel text-xl tracking-[0.2em] text-[#ffd93d] uppercase placeholder:text-purple-800"
            />
          </div>

          <div>
            <label htmlFor="host-name-input" className="mb-2 block font-arcade text-xs font-bold uppercase text-[#00f0ff]">
              Nombre del Presentador
            </label>
            <input
              id="host-name-input"
              type="text"
              autoFocus={hasPrefilledCode}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
              placeholder="Ej. Ana"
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
            className="pixel-btn flex w-full touch-manipulation items-center justify-center gap-3 bg-[#ffd93d] px-6 py-4 font-pixel text-xs text-[#14082b] disabled:opacity-60 sm:text-sm"
          >
            <LogIn className="h-5 w-5" />
            {submitting ? 'CONECTANDO...' : 'ENTRAR COMO PRESENTADOR'}
          </button>

          <p className="text-center text-xs font-semibold text-purple-200/75">
            Si saliste por error, vuelve a ingresar el código para retomar la partida.
          </p>
        </form>
      </div>
    </main>
  )
}
