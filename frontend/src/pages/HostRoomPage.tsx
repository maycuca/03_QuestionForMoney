import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Flag,
  LayoutGrid,
  Mic,
  Play,
  QrCode,
  SkipForward,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react'
import { CountdownTimer } from '../components/CountdownTimer'
import { GameBoard } from '../components/GameBoard'
import { JoinQrCard } from '../components/JoinQrCard'
import { PodiumView } from '../components/PodiumView'
import { Scoreboard } from '../components/Scoreboard'
import { useGameRoom } from '../hooks/useGameRoom'
import { formatPesos } from '../utils/currency'

interface HostRoomPageProps {
  pin: string
  onNavigate: (path: string) => void
}

export function HostRoomPage({ pin, onNavigate }: HostRoomPageProps) {
  const { snapshot, connectionState, clockOffsetMs, error, bannerMessage, loading, actions } =
    useGameRoom(pin, 'HOST')
  const [copied, setCopied] = useState(false)
  const [showQrModal, setShowQrModal] = useState(false)
  const [mobileTab, setMobileTab] = useState<'board' | 'scores'>('board')

  const handleCopyPin = async () => {
    try {
      await navigator.clipboard.writeText(pin.toUpperCase())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4 text-center font-pixel text-sm text-[#ffd93d] sm:text-lg">
        CARGANDO PRESENTADOR...
      </div>
    )
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-5 px-6 text-center">
        <p className="font-arcade text-lg font-bold text-[#ff4757]">
          {error ?? 'No se encontró tu sesión de presentador para esta sala.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/join/host')}
          className="pixel-btn inline-flex items-center gap-2 bg-[#ffd93d] px-6 py-3 font-pixel text-xs text-[#14082b]"
        >
          <ArrowLeft className="h-5 w-5" />
          VOLVER A ACCESO
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] px-3 py-3 pb-8 sm:px-6 sm:py-5">
      {/* Barra superior compacta móvil / escritorio */}
      <header className="pixel-panel-gold sticky top-2 z-30 mx-auto mb-3 flex max-w-7xl flex-wrap items-center justify-between gap-2.5 bg-[#22104a] px-3 py-2.5 sm:mb-5 sm:gap-4 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#090315] bg-[#ffd93d] text-[#14082b] sm:h-10 sm:w-10">
            <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-arcade text-xs font-bold uppercase text-[#ffd93d]">
              HOST · {snapshot.host?.displayName ?? 'Presentador'}
            </p>
            <div className="flex flex-wrap items-center gap-2 font-arcade text-[11px] text-purple-100 sm:text-xs">
              <span className="inline-flex items-center gap-1 text-[#00f0ff]">
                <Users className="h-3.5 w-3.5" />
                {snapshot.players.length}/{snapshot.maxPlayers}
              </span>
              <span className="text-[#ff2e93]">|</span>
              <span className="inline-flex items-center gap-1 text-[#ffd93d]">
                <Clock className="h-3.5 w-3.5" />
                {snapshot.answerTimeSeconds}s
              </span>
              <span className="text-[#ff2e93]">|</span>
              <span className={connectionState === 'connected' ? 'text-[#39ff88]' : 'text-[#ffd93d]'}>
                {connectionState === 'connected' ? 'LIVE' : '...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {snapshot.status !== 'FINISHED' && snapshot.players.length < snapshot.maxPlayers && (
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="pixel-btn inline-flex touch-manipulation items-center gap-1.5 bg-[#00f0ff] px-2.5 py-1.5 font-arcade text-xs font-bold text-[#14082b] sm:px-3"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">QR Jugadores</span>
              <span className="sm:hidden">QR</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyPin}
            className="pixel-btn inline-flex touch-manipulation items-center gap-1.5 bg-[#331a6d] px-2.5 py-1.5 font-pixel text-[10px] text-white sm:px-3"
          >
            {snapshot.pin}
            {copied ? <Check className="h-3.5 w-3.5 text-[#39ff88]" /> : <Copy className="h-3.5 w-3.5" />}
          </button>

          {snapshot.status !== 'FINISHED' && snapshot.status !== 'LOBBY' && (
            <button
              type="button"
              onClick={actions.endGame}
              title="Finalizar partida"
              className="pixel-btn inline-flex touch-manipulation items-center gap-1.5 bg-[#ff4757] px-2.5 py-1.5 font-arcade text-xs font-bold text-white sm:px-3"
            >
              <Flag className="h-4 w-4" />
              <span className="hidden sm:inline">Fin</span>
            </button>
          )}
        </div>
      </header>

      {/* Notificaciones y errores */}
      <div className="mx-auto max-w-7xl space-y-2">
        {error && (
          <div className="pixel-panel-pink bg-[#3b0c22] px-3.5 py-2.5 font-arcade text-xs font-bold text-rose-200 sm:text-sm">
            {error}
          </div>
        )}
        {(snapshot.lastEventNote || bannerMessage) && snapshot.status !== 'LOBBY' && (
          <div className="pixel-panel bg-[#2c0e44] px-3.5 py-2 text-center font-arcade text-xs font-bold text-[#ffd93d] sm:text-sm">
            {snapshot.lastEventNote ?? bannerMessage}
          </div>
        )}
      </div>

      {/* Contenido principal del Presentador */}
      <main className="mx-auto mt-3 max-w-7xl sm:mt-5">
        {snapshot.status === 'LOBBY' && (
          <section className="mx-auto grid max-w-5xl grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <div className="pixel-panel-gold flex flex-col items-center justify-center bg-[#22104a] p-6 text-center sm:p-8 lg:col-span-7">
              <p className="font-arcade text-xs font-bold uppercase tracking-widest text-[#ff2e93] sm:text-sm">
                ★ CONTROL DEL PRESENTADOR ★
              </p>
              <h1 className="mt-3 font-pixel pixel-shadow-text text-lg leading-relaxed text-[#ffd93d] sm:text-2xl">
                ¡HOLA, {snapshot.host?.displayName?.toUpperCase()}!
              </h1>
              <p className="mt-3 max-w-md text-sm font-semibold text-purple-100 sm:text-base">
                Los jugadores escanean el QR cian en la TV o usan el código{' '}
                <span className="font-pixel text-xs text-[#00f0ff]">{snapshot.pin}</span>.
              </p>

              <button
                type="button"
                disabled={snapshot.players.length === 0}
                onClick={actions.startGame}
                className="pixel-btn mt-6 inline-flex w-full touch-manipulation items-center justify-center gap-3 bg-[#39ff88] px-8 py-4 font-pixel text-sm text-[#14082b] disabled:opacity-45 sm:mt-8 sm:w-auto sm:px-10 sm:py-5 sm:text-lg"
              >
                <Play className="h-6 w-6 fill-[#14082b]" />
                INICIAR PARTIDA
              </button>

              {snapshot.players.length === 0 && (
                <p className="animate-pixel-blink mt-3 font-arcade text-xs text-[#00f0ff]">
                  Esperando al menos 1 jugador conectado...
                </p>
              )}
            </div>

            <div className="lg:col-span-5">
              <Scoreboard players={snapshot.players} />
            </div>
          </section>
        )}

        {snapshot.status === 'BOARD_SELECTION' && (
          <section className="space-y-4">
            {/* Selector rápido Tablero / Dinero en móviles */}
            <div className="grid grid-cols-2 gap-2 xl:hidden">
              <button
                type="button"
                onClick={() => setMobileTab('board')}
                className={`pixel-btn inline-flex items-center justify-center gap-2 py-2.5 font-arcade text-xs font-bold uppercase ${
                  mobileTab === 'board'
                    ? 'bg-[#ffd93d] text-[#14082b]'
                    : 'bg-[#22104a] text-purple-200'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
                Tablero ({snapshot.remainingClues})
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('scores')}
                className={`pixel-btn inline-flex items-center justify-center gap-2 py-2.5 font-arcade text-xs font-bold uppercase ${
                  mobileTab === 'scores'
                    ? 'bg-[#ffd93d] text-[#14082b]'
                    : 'bg-[#22104a] text-purple-200'
                }`}
              >
                <Users className="h-4 w-4" />
                Dinero ({snapshot.players.length})
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className={`${mobileTab === 'board' ? 'block' : 'hidden'} xl:col-span-9 xl:block`}>
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="font-arcade text-sm font-bold uppercase text-[#ffd93d] sm:text-base">
                    Elige la siguiente casilla
                  </h2>
                  <span className="font-arcade text-xs text-[#00f0ff]">
                    Quedan: {snapshot.remainingClues}
                  </span>
                </div>
                <GameBoard board={snapshot.board} interactive={true} onSelectClue={actions.selectClue} />
              </div>
              <div className={`${mobileTab === 'scores' ? 'block' : 'hidden'} xl:col-span-3 xl:block`}>
                <Scoreboard
                  players={snapshot.players}
                  allowAdjust={true}
                  onAdjustScore={actions.adjustScore}
                />
              </div>
            </div>
          </section>
        )}

        {(snapshot.status === 'CLUE_REVEALED' ||
          snapshot.status === 'BUZZER_OPEN' ||
          snapshot.status === 'PLAYER_ANSWERING' ||
          snapshot.status === 'CLUE_RESOLVED') &&
          snapshot.activeClue && (
            <section className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
              <div className="pixel-panel-gold flex flex-col justify-between bg-[#22104a] p-4 sm:p-7 xl:col-span-9">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-[#090315] pb-3 sm:pb-4">
                    <span className="border-2 border-[#090315] bg-[#ff2e93] px-3 py-1 font-arcade text-xs font-bold uppercase text-white sm:text-base">
                      {snapshot.activeClue.categoryName}
                    </span>
                    <span className="font-pixel text-base text-[#ffd93d] tabular-nums sm:text-2xl">
                      {formatPesos(snapshot.activeClue.points)}
                    </span>
                  </div>

                  <div className="my-5 text-center sm:my-7">
                    <p className="text-xl leading-snug font-bold text-white sm:text-3xl">
                      {snapshot.activeClue.questionText}
                    </p>
                  </div>

                  {/* Respuesta privada exclusiva del Presentador */}
                  {snapshot.activeClue.correctAnswer && (
                    <div className="pixel-panel-green mx-auto mb-4 max-w-2xl bg-[#102d24] px-4 py-3 text-center sm:mb-6">
                      <p className="mb-1 inline-flex items-center gap-1.5 font-arcade text-[11px] font-bold uppercase text-[#39ff88]">
                        <Eye className="h-4 w-4" />
                        {snapshot.status === 'CLUE_RESOLVED'
                          ? 'RESPUESTA CORRECTA (EN TV)'
                          : 'RESPUESTA PRIVADA (SOLO TÚ)'}
                      </p>
                      <p className="text-xl font-bold text-white sm:text-2xl">
                        {snapshot.activeClue.correctAnswer}
                      </p>
                    </div>
                  )}

                  {snapshot.status === 'PLAYER_ANSWERING' &&
                    snapshot.activeClue.answerDeadlineEpochMs && (
                      <div className="mx-auto mb-4 max-w-xl space-y-2.5 sm:mb-6">
                        <div className="pixel-panel-cyan bg-[#14082b] px-4 py-2.5 text-center">
                          <p className="font-arcade text-[11px] font-bold uppercase text-[#00f0ff]">
                            TURNO DE RESPUESTA
                          </p>
                          <p className="mt-0.5 font-pixel text-base text-[#ffd93d] sm:text-xl">
                            {snapshot.activeClue.activeBuzzerPlayerName}
                          </p>
                        </div>
                        <CountdownTimer
                          deadlineEpochMs={snapshot.activeClue.answerDeadlineEpochMs}
                          totalSeconds={snapshot.answerTimeSeconds}
                          clockOffsetMs={clockOffsetMs}
                          soundEnabled={snapshot.soundEnabled}
                        />
                      </div>
                    )}
                </div>

                {/* Botones arcade al alcance del pulgar */}
                <div className="mt-3 border-t-4 border-[#090315] pt-4 sm:mt-4 sm:pt-6">
                  {snapshot.status === 'CLUE_REVEALED' && (
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                      <button
                        type="button"
                        onClick={actions.openBuzzer}
                        className="pixel-btn inline-flex w-full touch-manipulation items-center justify-center gap-3 bg-[#ffd93d] px-6 py-4 font-pixel text-sm text-[#14082b] sm:w-auto sm:text-base"
                      >
                        <Zap className="h-5 w-5" />
                        ABRIR BUZZER
                      </button>
                      <button
                        type="button"
                        onClick={actions.closeClue}
                        className="pixel-btn inline-flex w-full touch-manipulation items-center justify-center gap-2 bg-[#331a6d] px-6 py-3.5 font-arcade text-sm font-bold text-white sm:w-auto"
                      >
                        <SkipForward className="h-5 w-5" />
                        Cerrar pregunta
                      </button>
                    </div>
                  )}

                  {snapshot.status === 'BUZZER_OPEN' && (
                    <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                      <span className="pixel-panel-pink inline-flex w-full animate-pulse items-center justify-center gap-2 bg-[#ff2e93] px-5 py-3.5 font-pixel text-xs text-white sm:w-auto sm:text-sm">
                        <Zap className="h-5 w-5 text-[#ffd93d]" />
                        BUZZER ABIERTO...
                      </span>
                      <button
                        type="button"
                        onClick={actions.closeClue}
                        className="pixel-btn inline-flex w-full touch-manipulation items-center justify-center gap-2 bg-[#331a6d] px-5 py-3.5 font-arcade text-sm font-bold text-white sm:w-auto"
                      >
                        <SkipForward className="h-5 w-5" />
                        Nadie responde
                      </button>
                    </div>
                  )}

                  {snapshot.status === 'PLAYER_ANSWERING' && (
                    <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-center sm:gap-4">
                      <button
                        type="button"
                        onClick={() => actions.judgeAnswer(true)}
                        className="pixel-btn inline-flex touch-manipulation flex-col items-center justify-center gap-1 bg-[#39ff88] px-4 py-4 font-arcade text-sm font-bold text-[#14082b] sm:flex-row sm:gap-2 sm:px-7 sm:text-lg"
                      >
                        <CheckCircle2 className="h-6 w-6" />
                        <span>CORRECTA</span>
                        <span className="text-xs font-black">
                          (+{formatPesos(snapshot.activeClue.points)})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => actions.judgeAnswer(false)}
                        className="pixel-btn inline-flex touch-manipulation flex-col items-center justify-center gap-1 bg-[#ff4757] px-4 py-4 font-arcade text-sm font-bold text-white sm:flex-row sm:gap-2 sm:px-7 sm:text-lg"
                      >
                        <XCircle className="h-6 w-6" />
                        <span>INCORRECTA</span>
                        <span className="text-xs font-black">
                          (-{formatPesos(snapshot.activeClue.points)})
                        </span>
                      </button>
                    </div>
                  )}

                  {snapshot.status === 'CLUE_RESOLVED' && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={actions.returnToBoard}
                        className="pixel-btn inline-flex w-full touch-manipulation items-center justify-center gap-3 bg-[#ffd93d] px-8 py-4 font-pixel text-sm text-[#14082b] sm:w-auto sm:text-base"
                      >
                        {snapshot.remainingClues === 0 ? 'VER PODIO FINAL' : 'VOLVER AL TABLERO'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="xl:col-span-3">
                <Scoreboard
                  players={snapshot.players}
                  activeBuzzerPlayerId={snapshot.activeClue.activeBuzzerPlayerId}
                  allowAdjust={true}
                  onAdjustScore={actions.adjustScore}
                />
              </div>
            </section>
          )}

        {snapshot.status === 'FINISHED' && (
          <PodiumView players={snapshot.players} onBackHome={() => onNavigate('/')} />
        )}
      </main>

      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090315]/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Código QR para unir jugadores"
        >
          <div className="relative w-full max-w-md">
            <button
              type="button"
              aria-label="Cerrar código QR"
              onClick={() => setShowQrModal(false)}
              className="pixel-btn absolute top-3 right-3 z-10 bg-[#ff2e93] p-2 text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <JoinQrCard
              mode="player"
              code={snapshot.pin}
              size={220}
              subtitle={`${snapshot.players.length} / ${snapshot.maxPlayers} jugadores conectados`}
            />
          </div>
        </div>
      )}
    </div>
  )
}
