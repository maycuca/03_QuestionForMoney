import { Award, Home, Trophy } from 'lucide-react'
import type { PlayerView } from '../types/game'
import { formatPesos } from '../utils/currency'

interface PodiumViewProps {
  players: PlayerView[]
  onBackHome: () => void
}

export function PodiumView({ players, onBackHome }: PodiumViewProps) {
  const ranked = [...players].sort((a, b) => b.score - a.score)

  return (
    <div className="pixel-panel-gold mx-auto max-w-3xl bg-[#22104a] p-6 text-center sm:p-8">
      <div className="animate-pixel-float mx-auto mb-4 flex h-20 w-20 items-center justify-center border-4 border-[#090315] bg-[#ffd93d] text-[#14082b] shadow-[5px_5px_0px_#090315]">
        <Trophy className="h-11 w-11" />
      </div>
      <h2 className="font-pixel pixel-shadow-text text-xl leading-snug text-[#ffd93d] sm:text-3xl">
        ¡FIN DEL JUEGO!
      </h2>
      <p className="mt-2 font-arcade text-sm font-bold uppercase text-[#00f0ff] sm:text-base">
        ★ DINERO ACUMULADO FINAL ★
      </p>

      <div className="mt-7 space-y-3 text-left">
        {ranked.map((player, index) => (
          <div
            key={player.id}
            className={`flex items-center justify-between gap-3 border-4 border-[#090315] px-4 py-4 shadow-[4px_4px_0px_#090315] sm:px-6 ${
              index === 0 ? 'bg-[#ff2e93]/35 ring-2 ring-[#ffd93d]' : 'bg-[#14082b]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center border-2 border-[#090315] font-pixel text-base ${
                  index === 0
                    ? 'bg-[#ffd93d] text-[#14082b]'
                    : index === 1
                      ? 'bg-[#00f0ff] text-[#14082b]'
                      : index === 2
                        ? 'bg-[#ff2e93] text-white'
                        : 'bg-[#331a6d] text-white'
                }`}
              >
                {index + 1}
              </span>
              <p className="flex items-center gap-2 truncate font-arcade text-base font-bold text-white sm:text-xl">
                {player.displayName}
                {index === 0 && <Award className="h-5 w-5 shrink-0 text-[#ffd93d]" />}
              </p>
            </div>

            <span className="shrink-0 font-pixel text-sm text-[#39ff88] tabular-nums sm:text-lg">
              {formatPesos(player.score)}
            </span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onBackHome}
        className="pixel-btn mt-8 inline-flex items-center gap-3 bg-[#ffd93d] px-8 py-4 font-pixel text-sm text-[#14082b] sm:text-base"
      >
        <Home className="h-5 w-5" />
        VOLVER AL INICIO
      </button>
    </div>
  )
}
