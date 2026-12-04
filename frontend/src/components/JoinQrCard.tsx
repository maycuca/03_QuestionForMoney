import { useEffect, useState } from 'react'
import { Check, Copy, Mic, Users } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { getNetworkInfo } from '../services/api'
import { BASE_PATH } from '../utils/basePath'

export type QrMode = 'host' | 'player'

interface JoinQrCardProps {
  mode: QrMode
  code: string
  size?: number
  subtitle?: string
  statusBadge?: React.ReactNode
}

export function buildJoinUrl(
  mode: QrMode,
  code: string,
  loc: Pick<Location, 'protocol' | 'hostname' | 'port' | 'origin'>,
  lanIp: string | null,
  basePath: string = BASE_PATH
): string {
  const cleanCode = code.trim().toUpperCase()
  const isLocalhost = loc.hostname === 'localhost' || loc.hostname === '127.0.0.1'
  const baseOrigin =
    isLocalhost && lanIp
      ? `${loc.protocol}//${lanIp}${loc.port ? `:${loc.port}` : ''}`
      : loc.origin
  const normalizedBase = basePath === '/' ? '' : basePath.replace(/\/+$/, '')
  if (mode === 'host') {
    return `${baseOrigin}${normalizedBase}/join/host?code=${encodeURIComponent(cleanCode)}`
  }
  return `${baseOrigin}${normalizedBase}/join?pin=${encodeURIComponent(cleanCode)}`
}

export function JoinQrCard({ mode, code, size = 190, subtitle, statusBadge }: JoinQrCardProps) {
  const [lanIp, setLanIp] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let mounted = true
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    if (!isLocalhost) return

    getNetworkInfo()
      .then((info) => {
        if (mounted && info.lanIp) {
          setLanIp(info.lanIp)
        }
      })
      .catch(() => {
        // Keep default origin
      })

    return () => {
      mounted = false
    }
  }, [])

  const joinUrl = buildJoinUrl(mode, code, window.location, lanIp)
  const isHost = mode === 'host'

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div
      data-testid={`join-qr-card-${mode}`}
      className={`flex flex-col items-center p-5 text-center ${
        isHost ? 'pixel-panel-gold bg-[#261252]' : 'pixel-panel-cyan bg-[#1b124d]'
      }`}
    >
      <div className="mb-2 flex w-full items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-2 font-arcade text-sm font-bold uppercase ${
            isHost ? 'text-[#ffd93d]' : 'text-[#00f0ff]'
          }`}
        >
          {isHost ? <Mic className="h-5 w-5" /> : <Users className="h-5 w-5" />}
          {isHost ? 'Presentador' : 'Jugadores'}
        </span>
        {statusBadge}
      </div>

      {subtitle && <p className="mb-4 w-full text-left text-xs font-semibold text-purple-200/85">{subtitle}</p>}

      <div className="border-4 border-[#090315] bg-white p-3.5 shadow-[5px_5px_0px_#090315]">
        <QRCodeSVG
          value={joinUrl}
          size={size}
          level="M"
          bgColor="#ffffff"
          fgColor="#14082b"
          title={`Código QR para ${isHost ? 'Presentador' : 'Jugadores'} (${code.toUpperCase()})`}
        />
      </div>

      <div className="mt-4 flex flex-col items-center">
        <span className="font-arcade text-[11px] uppercase tracking-wider text-purple-200/80">
          {isHost ? 'Código de Presentador' : 'Código de Jugadores'}
        </span>
        <span
          data-testid={`join-code-${mode}`}
          className={`mt-1.5 border-4 border-[#090315] px-4 py-1.5 font-pixel text-lg tracking-widest shadow-[4px_4px_0px_#090315] sm:text-xl ${
            isHost ? 'bg-[#ffd93d] text-[#14082b]' : 'bg-[#00f0ff] text-[#14082b]'
          }`}
        >
          {code.toUpperCase()}
        </span>
      </div>

      <div className="mt-4 flex w-full items-center justify-between gap-2 border-2 border-[#090315] bg-[#14082b] px-3 py-2">
        <span
          data-testid={`join-qr-url-${mode}`}
          className="truncate font-mono text-xs font-semibold text-purple-100"
          title={joinUrl}
        >
          {joinUrl}
        </span>
        <button
          type="button"
          onClick={handleCopyUrl}
          title="Copiar enlace"
          className="shrink-0 border-2 border-[#090315] bg-[#331a6d] p-1.5 text-[#ffd93d] transition hover:bg-[#492796]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#39ff88]" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  )
}
