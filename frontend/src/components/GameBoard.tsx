import type { BoardView } from '../types/game'

interface GameBoardProps {
  board: BoardView
  interactive: boolean
  onSelectClue?: (clueId: string) => void
}

const CATEGORY_COLORS = [
  'bg-[#ff2e93] text-white',
  'bg-[#00d2ff] text-[#14082b]',
  'bg-[#ffd93d] text-[#14082b]',
  'bg-[#39ff88] text-[#14082b]',
  'bg-[#a855f7] text-white',
]

export function GameBoard({ board, interactive, onSelectClue }: GameBoardProps) {
  const maxRows = Math.max(...board.categories.map((c) => c.clues.length), 0)

  return (
    <div className="w-full">
      {/* Vista móvil (< md): tarjetas 8-bit apiladas por categoría, cero scroll horizontal */}
      <div className="space-y-3 md:hidden">
        {board.categories.map((category, idx) => {
          const headerColor = CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
          return (
            <div key={category.id} className="pixel-panel bg-[#1b0c3b] p-3">
              <div className={`mb-2.5 border-2 border-[#090315] px-2.5 py-1.5 font-arcade text-xs font-bold uppercase ${headerColor}`}>
                {category.name}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {category.clues.map((clue) => {
                  const disabled = !interactive || clue.answered
                  return (
                    <button
                      key={clue.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelectClue?.(clue.id)}
                      className={`flex min-h-14 touch-manipulation flex-col items-center justify-center border-2 border-[#090315] px-1 py-2 transition-all ${
                        clue.answered
                          ? 'bg-[#0e0621] text-purple-900'
                          : interactive
                            ? 'pixel-btn cursor-pointer bg-[#2c1566] text-[#ffd93d]'
                            : 'bg-[#261257] text-[#ffd93d]'
                      }`}
                    >
                      {clue.answered ? (
                        <span className="font-pixel text-xs">X</span>
                      ) : (
                        <>
                          <span className="font-pixel text-xs leading-none tabular-nums">
                            ${clue.points}
                          </span>
                          <span className="mt-1 font-arcade text-[9px] uppercase text-[#00f0ff]">
                            {clue.points === 1 ? 'peso' : 'pesos'}
                          </span>
                        </>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Vista Tablet / Escritorio / TV (md+): tablero arcade 5×5 */}
      <div
        className="hidden gap-3 md:grid"
        style={{ gridTemplateColumns: `repeat(${board.categories.length}, minmax(0, 1fr))` }}
      >
        {board.categories.map((category, idx) => {
          const headerColor = CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
          return (
            <div
              key={category.id}
              className={`pixel-panel flex min-h-20 items-center justify-center p-3 text-center ${headerColor}`}
            >
              <span className="font-arcade text-sm font-bold uppercase leading-tight lg:text-base">
                {category.name}
              </span>
            </div>
          )
        })}

        {Array.from({ length: maxRows }).map((_, rowIndex) =>
          board.categories.map((category) => {
            const clue = category.clues[rowIndex]
            if (!clue) {
              return <div key={`${category.id}-empty-${rowIndex}`} className="min-h-20 bg-[#0c041c]/40" />
            }

            const disabled = !interactive || clue.answered

            return (
              <button
                key={clue.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectClue?.(clue.id)}
                className={`flex min-h-24 flex-col items-center justify-center px-2 py-3 lg:min-h-28 ${
                  clue.answered
                    ? 'border-4 border-[#090315] bg-[#0e0621]/85 text-purple-900'
                    : interactive
                      ? 'pixel-btn cursor-pointer bg-[#2a1463] text-[#ffd93d] hover:bg-[#3a1d88]'
                      : 'pixel-panel bg-[#241154] text-[#ffd93d]'
                }`}
              >
                {clue.answered ? (
                  <span className="font-pixel text-lg">—</span>
                ) : (
                  <>
                    <span className="font-pixel pixel-shadow-text text-xl tabular-nums lg:text-2xl">
                      ${clue.points}
                    </span>
                    <span className="mt-1.5 font-arcade text-xs font-bold uppercase text-[#00f0ff]">
                      {clue.points === 1 ? 'peso' : 'pesos'}
                    </span>
                  </>
                )}
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
