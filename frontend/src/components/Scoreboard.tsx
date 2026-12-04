import { Coins, Minus, Plus, Wifi, WifiOff } from 'lucide-react'
import type { PlayerView } from '../types/game'
import { formatPesosShort } from '../utils/currency'

interface ScoreboardProps {
  players: PlayerView[]
  activeBuzzerPlayerId?: string | null
  currentParticipantId?: string
  allowAdjust?: boolean
  onAdjustScore?: (playerId: string, delta: number) => void
}

export function Scoreboard({
  players,
  activeBuzzerPlayerId,
  currentParticipantId,
  allowAdjust = false,
  onAdjustScore,
}: ScoreboardProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score)

  return (
    <div className="pixel-panel bg-[#1c0d3f] p-3 sm:p-4">
      <h3 className="mb-3 flex items-center gap-2 font-arcade text-xs font-bold uppercase tracking-wider text-[#ffd93d] sm:text-sm">
        <Coins className="h-4 w-4 text-[#ffd93d]" />
        Dinero en vivo
      </h3>

      {sorted.length === 0 ? (
        <p className="py-4 text-center font-arcade text-xs text-purple-200/70">
          Esperando jugadores...
        </p>
      ) : (
        <ul className="space-y-2">
          {sorted.map((player) => {
            const isAnswering = player.id === activeBuzzerPlayerId
            const isMe = player.id === currentParticipantId
            const unit = Math.abs(player.score) === 1 ? 'peso' : 'pesos'
            return (
              <li
                key={player.id}
                className={`flex items-center justify-between gap-2 border-2 border-[#090315] px-3 py-2.5 shadow-[3px_3px_0px_#090315] ${
                  isAnswering
                    ? 'bg-[#ff2e93]/35 ring-2 ring-[#ffd93d]'
                    : isMe
                      ? 'bg-[#00f0ff]/15 ring-2 ring-[#00f0ff]'
                      : 'bg-[#14082b]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {player.connected ? (
                      <Wifi className="h-4 w-4 shrink-0 text-[#39ff88]" aria-label="Conectado" />
                    ) : (
                      <WifiOff className="h-4 w-4 shrink-0 text-slate-500" aria-label="Desconectado" />
                    )}
                    <span className="truncate font-arcade text-xs font-bold text-white sm:text-sm">
                      {player.displayName}
                      {isMe ? ' (TÚ)' : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  {allowAdjust && onAdjustScore && (
                    <button
                      type="button"
                      title="Restar $1 peso"
                      onClick={() => onAdjustScore(player.id, -1)}
                      className="touch-manipulation border-2 border-[#090315] bg-[#ff4757] p-1.5 text-white active:translate-y-0.5"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <div className="min-w-14 text-right sm:min-w-18">
                    <span
                      className={`block font-pixel text-sm leading-none tabular-nums sm:text-base ${
                        player.score < 0 ? 'text-[#ff4757]' : 'text-[#ffd93d]'
                      }`}
                    >
                      {formatPesosShort(player.score)}
                    </span>
                    <span className="mt-0.5 block font-arcade text-[9px] uppercase text-[#00f0ff]">
                      {unit}
                    </span>
                  </div>

                  {allowAdjust && onAdjustScore && (
                    <button
                      type="button"
                      title="Sumar $1 peso"
                      onClick={() => onAdjustScore(player.id, 1)}
                      className="touch-manipulation border-2 border-[#090315] bg-[#39ff88] p-1.5 text-[#14082b] active:translate-y-0.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
