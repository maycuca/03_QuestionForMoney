import { ArrowLeft, CheckCircle2, Users } from 'lucide-react'
import { BuzzerButton } from '../components/BuzzerButton'
import { CountdownTimer } from '../components/CountdownTimer'
import { GameBoard } from '../components/GameBoard'
import { PodiumView } from '../components/PodiumView'
import { Scoreboard } from '../components/Scoreboard'
import { useGameRoom } from '../hooks/useGameRoom'
import { formatPesos } from '../utils/currency'

interface PlayerRoomPageProps {
  pin: string
  onNavigate: (path: string) => void
}

export function PlayerRoomPage({ pin, onNavigate }: PlayerRoomPageProps) {
  const { snapshot, connectionState, clockOffsetMs, error, bannerMessage, loading, actions } =
    useGameRoom(pin, 'PLAYER')

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4 text-center font-pixel text-sm text-[#00f0ff]">
        CONECTANDO A SALA {pin}...
      </div>
    )
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="font-arcade text-lg font-bold text-[#ff4757]">
          {error ?? 'No se encontró tu sesión en esta sala.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate(`/join?pin=${pin}`)}
          className="pixel-btn inline-flex items-center gap-2 bg-[#00f0ff] px-6 py-3 font-pixel text-xs text-[#14082b]"
        >
          <ArrowLeft className="h-5 w-5" />
          UNIRME DE NUEVO
        </button>
      </div>
    )
  }

  const me = snapshot.players.find((p) => p.id === snapshot.viewerParticipantId)

  return (
    <div className="flex min-h-[100dvh] flex-col px-3 py-3 pb-6 sm:px-6 sm:py-4">
      <header className="pixel-panel-cyan sticky top-2 z-30 mx-auto mb-3 flex w-full max-w-5xl items-center justify-between gap-3 bg-[#1c0d3f] px-3.5 py-2.5 sm:mb-4 sm:px-4 sm:py-3">
        <div className="min-w-0">
          <p className="truncate font-arcade text-[11px] font-bold uppercase text-[#00f0ff] sm:text-xs">
            SALA {snapshot.pin} · {connectionState === 'connected' ? 'EN VIVO' : 'RECONECTANDO'}
          </p>
          <p className="truncate font-pixel text-xs text-white sm:text-sm">
            {me?.displayName ?? 'JUGADOR'}
          </p>
        </div>

        <div className="shrink-0 border-2 border-[#090315] bg-[#14082b] px-3 py-1.5 text-right sm:px-4">
          <p className="font-arcade text-[10px] font-bold uppercase text-[#ffd93d]">
            TU DINERO
          </p>
          <p className="font-pixel text-sm leading-tight text-[#39ff88] tabular-nums sm:text-base">
            {formatPesos(me?.score ?? 0)}
          </p>
        </div>
      </header>

      {error && (
        <div className="pixel-panel-pink mx-auto mb-3 w-full max-w-5xl bg-[#3b0c22] px-3.5 py-2.5 font-arcade text-xs font-bold text-rose-200">
          {error}
        </div>
      )}

      {(snapshot.lastEventNote || bannerMessage) && snapshot.status !== 'LOBBY' && (
        <div className="pixel-panel mx-auto mb-3 w-full max-w-5xl bg-[#2c0e44] px-3.5 py-2 text-center font-arcade text-xs font-bold text-[#ffd93d] sm:text-sm">
          {snapshot.lastEventNote ?? bannerMessage}
        </div>
      )}

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
        {snapshot.status === 'LOBBY' && (
          <section className="pixel-panel-cyan bg-[#22104a] p-6 text-center sm:p-8">
            <Users className="animate-pixel-float mx-auto mb-3 h-11 w-11 text-[#ffd93d]" />
            <h1 className="font-pixel pixel-shadow-text text-lg text-[#39ff88] sm:text-2xl">
              ¡ESTÁS DENTRO!
            </h1>
            <p className="mt-3 font-arcade text-xs font-bold text-purple-100 sm:text-sm">
              Esperando al presentador para iniciar ({snapshot.players.length}/{snapshot.maxPlayers} jugadores).
            </p>
            <div className="mx-auto mt-5 max-w-md text-left">
              <Scoreboard
                players={snapshot.players}
                currentParticipantId={snapshot.viewerParticipantId}
              />
            </div>
          </section>
        )}

        {snapshot.status === 'BOARD_SELECTION' && (
          <section className="space-y-4">
            <div className="pixel-panel bg-[#22104a] px-4 py-3 text-center">
              <p className="animate-pixel-blink font-arcade text-sm font-bold uppercase text-[#ffd93d] sm:text-base">
                El presentador está eligiendo casilla...
              </p>
            </div>
            <GameBoard board={snapshot.board} interactive={false} />
            <Scoreboard
              players={snapshot.players}
              currentParticipantId={snapshot.viewerParticipantId}
            />
          </section>
        )}

        {(snapshot.status === 'CLUE_REVEALED' ||
          snapshot.status === 'BUZZER_OPEN' ||
          snapshot.status === 'PLAYER_ANSWERING' ||
          snapshot.status === 'CLUE_RESOLVED') &&
          snapshot.activeClue && (
            <section className="flex flex-1 flex-col gap-3.5 sm:gap-5">
              <div className="pixel-panel-gold bg-[#22104a] p-4 text-center sm:p-6">
                <div className="mb-3 flex items-center justify-between gap-2 border-b-2 border-[#090315] pb-2.5">
                  <span className="border-2 border-[#090315] bg-[#ff2e93] px-2.5 py-1 font-arcade text-xs font-bold uppercase text-white">
                    {snapshot.activeClue.categoryName}
                  </span>
                  <span className="font-pixel text-sm text-[#ffd93d] tabular-nums sm:text-lg">
                    {formatPesos(snapshot.activeClue.points)}
                  </span>
                </div>
                <p className="my-3 text-xl leading-snug font-bold text-white sm:my-5 sm:text-3xl">
                  {snapshot.activeClue.questionText}
                </p>

                {snapshot.status === 'CLUE_RESOLVED' && snapshot.activeClue.correctAnswer && (
                  <div className="pixel-panel-green mt-3 bg-[#102d24] px-4 py-2.5">
                    <p className="inline-flex items-center gap-1.5 font-arcade text-[11px] font-bold uppercase text-[#39ff88]">
                      <CheckCircle2 className="h-4 w-4" />
                      RESPUESTA CORRECTA
                    </p>
                    <p className="mt-1 text-lg font-bold text-white sm:text-xl">
                      {snapshot.activeClue.correctAnswer}
                    </p>
                  </div>
                )}
              </div>

              {snapshot.status === 'PLAYER_ANSWERING' &&
                snapshot.activeClue.answerDeadlineEpochMs && (
                  <CountdownTimer
                    deadlineEpochMs={snapshot.activeClue.answerDeadlineEpochMs}
                    totalSeconds={snapshot.answerTimeSeconds}
                    clockOffsetMs={clockOffsetMs}
                    soundEnabled={snapshot.soundEnabled}
                  />
                )}

              <div className="mt-auto">
                <BuzzerButton
                  status={snapshot.status}
                  activeClue={snapshot.activeClue}
                  playerId={snapshot.viewerParticipantId}
                  onBuzz={actions.buzz}
                />
              </div>

              <Scoreboard
                players={snapshot.players}
                activeBuzzerPlayerId={snapshot.activeClue.activeBuzzerPlayerId}
                currentParticipantId={snapshot.viewerParticipantId}
              />
            </section>
          )}

        {snapshot.status === 'FINISHED' && (
          <PodiumView players={snapshot.players} onBackHome={() => onNavigate('/')} />
        )}
      </main>
    </div>
  )
}
