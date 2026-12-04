import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Mic,
  QrCode,
  Tv,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react'
import { CountdownTimer } from '../components/CountdownTimer'
import { GameBoard } from '../components/GameBoard'
import { JoinQrCard } from '../components/JoinQrCard'
import { PodiumView } from '../components/PodiumView'
import { Scoreboard } from '../components/Scoreboard'
import { useGameRoom } from '../hooks/useGameRoom'
import { formatPesos } from '../utils/currency'

interface TvRoomPageProps {
  pin: string
  onNavigate: (path: string) => void
}

export function TvRoomPage({ pin, onNavigate }: TvRoomPageProps) {
  const { snapshot, connectionState, clockOffsetMs, error, bannerMessage, loading } =
    useGameRoom(pin, 'DISPLAY')
  const [showHostReconnectQr, setShowHostReconnectQr] = useState(false)

  useEffect(() => {
    if (snapshot?.host?.connected) {
      setShowHostReconnectQr(false)
    }
  }, [snapshot?.host?.connected])

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center font-pixel text-lg text-[#ffd93d] sm:text-2xl">
        CARGANDO SALA {pin}...
      </div>
    )
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-5 px-6 text-center">
        <p className="font-arcade text-xl font-bold text-[#ff4757]">
          {error ?? 'No se pudo cargar la pantalla de la sala.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="pixel-btn inline-flex items-center gap-2 bg-[#ffd93d] px-6 py-3 font-pixel text-xs text-[#14082b]"
        >
          <ArrowLeft className="h-5 w-5" />
          VOLVER AL INICIO
        </button>
      </div>
    )
  }

  const hostReady = snapshot.host !== null
  const canHostStart = hostReady && snapshot.players.length > 0

  return (
    <div className="min-h-[100dvh] px-4 py-4 sm:px-8 sm:py-5">
      {/* Cabecera TV Arcade */}
      <header className="pixel-panel mx-auto mb-5 flex max-w-7xl flex-wrap items-center justify-between gap-4 bg-[#22104a] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="pixel-btn bg-[#331a6d] px-3 py-2 font-arcade text-xs font-bold uppercase text-white"
          >
            Inicio
          </button>
          <div>
            <p className="inline-flex items-center gap-2 font-pixel text-[11px] text-[#ffd93d] sm:text-xs">
              <Tv className="h-4 w-4 text-[#ff2e93]" />
              PREGUNTAS POR DINERO
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3 font-arcade text-xs text-purple-100">
              <span className="inline-flex items-center gap-1.5 text-[#ffd93d]">
                <Mic className="h-4 w-4" />
                {snapshot.host ? snapshot.host.displayName : 'Sin presentador (0/1)'}
              </span>
              <span className="text-[#ff2e93]">|</span>
              <span className="inline-flex items-center gap-1.5 text-[#00f0ff]">
                <Users className="h-4 w-4" />
                {snapshot.players.length} / {snapshot.maxPlayers}
              </span>
              <span className="text-[#ff2e93]">|</span>
              <span className="inline-flex items-center gap-1.5 text-[#39ff88]">
                <Clock className="h-4 w-4" />
                {snapshot.answerTimeSeconds}s
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`border-2 border-[#090315] px-3 py-1 font-arcade text-xs font-bold uppercase ${
              connectionState === 'connected'
                ? 'bg-[#39ff88] text-[#14082b]'
                : 'bg-[#ffd93d] text-[#14082b]'
            }`}
          >
            {connectionState === 'connected' ? 'EN VIVO' : 'RECONECTANDO'}
          </span>
          <span className="border-2 border-[#090315] bg-[#00f0ff] px-3.5 py-1 font-pixel text-xs text-[#14082b]">
            PIN: {snapshot.pin}
          </span>
        </div>
      </header>

      {/* Aviso de reconexión si el Presentador sale durante la partida */}
      {snapshot.status !== 'LOBBY' &&
        snapshot.status !== 'FINISHED' &&
        snapshot.host &&
        !snapshot.host.connected &&
        snapshot.hostPin && (
          <div className="pixel-panel-gold mx-auto mb-5 flex max-w-7xl flex-wrap items-center justify-between gap-4 bg-[#3d164a] px-5 py-3.5">
            <div className="flex items-center gap-3 text-[#ffd93d]">
              <WifiOff className="h-6 w-6 shrink-0" />
              <p className="font-arcade text-sm font-bold sm:text-base">
                Presentador desconectado ({snapshot.host.displayName}) · Código:{' '}
                <span className="font-pixel text-white">{snapshot.hostPin}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHostReconnectQr(true)}
              className="pixel-btn inline-flex items-center gap-2 bg-[#ffd93d] px-4 py-2 font-arcade text-xs font-bold uppercase text-[#14082b]"
            >
              <QrCode className="h-4 w-4" />
              Mostrar QR Presentador
            </button>
          </div>
        )}

      {(snapshot.lastEventNote || bannerMessage) && snapshot.status !== 'LOBBY' && (
        <div className="pixel-panel-pink mx-auto mb-5 max-w-7xl bg-[#2c0e44] px-5 py-3 text-center font-arcade text-base font-bold text-[#ffd93d]">
          {snapshot.lastEventNote ?? bannerMessage}
        </div>
      )}

      <main className="mx-auto max-w-7xl">
        {/* LOBBY TV CON DOS CÓDIGOS Y DOS QR */}
        {snapshot.status === 'LOBBY' && (
          <section className="space-y-6">
            <div className="pixel-panel-pink bg-[#24104e] px-6 py-4 text-center">
              <h1 className="font-pixel pixel-shadow-text text-lg leading-snug text-[#ffd93d] sm:text-2xl">
                ★ LOBBY — ESCANEA TU QR ★
              </h1>
              <p className="mt-2 font-arcade text-xs font-bold text-[#00f0ff] sm:text-base">
                {!hostReady
                  ? 'El Presentador escanea el QR dorado (máx. 1) y los Jugadores el QR cian.'
                  : !canHostStart
                    ? `Presentador listo (${snapshot.host?.displayName}). Esperando al menos 1 jugador...`
                    : `¡LISTOS! ${snapshot.host?.displayName} puede iniciar la partida desde su celular.`}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* QR 1: PRESENTADOR (MÁX 1) */}
              <div className="flex flex-col gap-4 lg:col-span-4">
                {snapshot.hostPin && (
                  <JoinQrCard
                    mode="host"
                    code={snapshot.hostPin}
                    size={200}
                    subtitle="Solo 1 presentador · controla e inicia el juego"
                    statusBadge={
                      <span
                        className={`border-2 border-[#090315] px-2.5 py-0.5 font-pixel text-[10px] ${
                          hostReady
                            ? 'bg-[#39ff88] text-[#14082b]'
                            : 'bg-[#ffd93d] text-[#14082b]'
                        }`}
                      >
                        {hostReady ? '1/1' : '0/1'}
                      </span>
                    }
                  />
                )}

                <div className="pixel-panel bg-[#1c0d3f] p-4">
                  <p className="font-arcade text-xs font-bold uppercase text-[#ffd93d]">
                    Estado del Presentador
                  </p>
                  {snapshot.host ? (
                    <div className="mt-2 flex items-center justify-between border-2 border-[#090315] bg-[#102d24] px-4 py-3">
                      <span className="flex items-center gap-2 font-arcade text-base font-bold text-[#39ff88]">
                        <CheckCircle2 className="h-5 w-5" />
                        {snapshot.host.displayName}
                      </span>
                      {snapshot.host.connected ? (
                        <Wifi className="h-5 w-5 text-[#39ff88]" aria-label="Presentador conectado" />
                      ) : (
                        <WifiOff className="h-5 w-5 text-slate-400" aria-label="Presentador desconectado" />
                      )}
                    </div>
                  ) : (
                    <p className="animate-pixel-blink mt-2 font-arcade text-xs text-purple-200/80">
                      Esperando presentador...
                    </p>
                  )}
                </div>
              </div>

              {/* QR 2: JUGADORES */}
              <div className="lg:col-span-4">
                <JoinQrCard
                  mode="player"
                  code={snapshot.pin}
                  size={200}
                  subtitle={`Hasta ${snapshot.maxPlayers} jugadores · buzzer en vivo`}
                  statusBadge={
                    <span className="border-2 border-[#090315] bg-[#00f0ff] px-2.5 py-0.5 font-pixel text-[10px] text-[#14082b]">
                      {snapshot.players.length}/{snapshot.maxPlayers}
                    </span>
                  }
                />
              </div>

              {/* LISTA EN VIVO DE JUGADORES */}
              <div className="lg:col-span-4">
                <Scoreboard players={snapshot.players} />
              </div>
            </div>
          </section>
        )}

        {/* TABLERO TV (SOLO LECTURA) */}
        {snapshot.status === 'BOARD_SELECTION' && (
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-9">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-arcade text-base font-bold uppercase text-[#ffd93d] sm:text-xl">
                  {snapshot.host?.displayName ?? 'El presentador'} está eligiendo casilla...
                </h2>
                <span className="border-2 border-[#090315] bg-[#22104a] px-3 py-1 font-arcade text-xs font-bold text-[#00f0ff]">
                  Quedan {snapshot.remainingClues} preguntas
                </span>
              </div>
              <GameBoard board={snapshot.board} interactive={false} />
            </div>
            <div className="xl:col-span-3">
              <Scoreboard players={snapshot.players} />
            </div>
          </section>
        )}

        {/* PISTA ACTIVA EN TV (NUNCA MUESTRA RESPUESTA HASTA CLUE_RESOLVED) */}
        {(snapshot.status === 'CLUE_REVEALED' ||
          snapshot.status === 'BUZZER_OPEN' ||
          snapshot.status === 'PLAYER_ANSWERING' ||
          snapshot.status === 'CLUE_RESOLVED') &&
          snapshot.activeClue && (
            <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="pixel-panel-gold flex flex-col justify-between bg-[#22104a] p-6 sm:p-10 xl:col-span-9">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-[#090315] pb-5">
                  <span className="border-4 border-[#090315] bg-[#ff2e93] px-4 py-2 font-arcade text-base font-bold uppercase text-white sm:text-xl">
                    {snapshot.activeClue.categoryName}
                  </span>
                  <span className="font-pixel pixel-shadow-text text-xl text-[#ffd93d] tabular-nums sm:text-3xl">
                    {formatPesos(snapshot.activeClue.points)}
                  </span>
                </div>

                <div className="my-10 text-center sm:my-14">
                  <p className="text-3xl leading-snug font-bold text-white drop-shadow-[3px_3px_0px_#090315] sm:text-5xl">
                    {snapshot.activeClue.questionText}
                  </p>
                </div>

                <div className="space-y-4">
                  {snapshot.status === 'CLUE_REVEALED' && (
                    <p className="animate-pixel-blink text-center font-arcade text-base font-bold uppercase text-[#00f0ff] sm:text-lg">
                      ¡Atentos! El presentador abrirá el buzzer...
                    </p>
                  )}

                  {snapshot.status === 'BUZZER_OPEN' && (
                    <div className="pixel-panel-pink mx-auto flex max-w-lg animate-pulse items-center justify-center gap-3 bg-[#ff2e93] px-6 py-4 font-pixel text-base text-white sm:text-xl">
                      <Zap className="h-7 w-7 text-[#ffd93d]" />
                      ¡BUZZER ABIERTO!
                    </div>
                  )}

                  {snapshot.status === 'PLAYER_ANSWERING' &&
                    snapshot.activeClue.answerDeadlineEpochMs && (
                      <div className="mx-auto max-w-xl space-y-4">
                        <div className="pixel-panel-cyan bg-[#14082b] px-6 py-4 text-center">
                          <p className="font-arcade text-xs font-bold uppercase text-[#00f0ff]">
                            ★ RESPONDE AHORA ★
                          </p>
                          <p className="mt-1 font-pixel text-xl text-[#ffd93d] sm:text-2xl">
                            {snapshot.activeClue.activeBuzzerPlayerName}
                          </p>
                        </div>
                        <CountdownTimer
                          deadlineEpochMs={snapshot.activeClue.answerDeadlineEpochMs}
                          totalSeconds={snapshot.answerTimeSeconds}
                          clockOffsetMs={clockOffsetMs}
                          large={true}
                          soundEnabled={snapshot.soundEnabled}
                        />
                      </div>
                    )}

                  {snapshot.status === 'CLUE_RESOLVED' && snapshot.activeClue.correctAnswer && (
                    <div className="pixel-panel-green mx-auto max-w-2xl bg-[#102d24] px-6 py-5 text-center">
                      <p className="mb-1 inline-flex items-center gap-2 font-arcade text-xs font-bold uppercase text-[#39ff88]">
                        <CheckCircle2 className="h-5 w-5" />
                        RESPUESTA CORRECTA
                      </p>
                      <p className="text-3xl font-bold text-white sm:text-4xl">
                        {snapshot.activeClue.correctAnswer}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="xl:col-span-3">
                <Scoreboard
                  players={snapshot.players}
                  activeBuzzerPlayerId={snapshot.activeClue.activeBuzzerPlayerId}
                />
              </div>
            </section>
          )}

        {snapshot.status === 'FINISHED' && (
          <PodiumView players={snapshot.players} onBackHome={() => onNavigate('/')} />
        )}
      </main>

      {showHostReconnectQr && snapshot.hostPin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090315]/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reconectar Presentador con código QR"
        >
          <div className="relative w-full max-w-md">
            <button
              type="button"
              aria-label="Cerrar QR de reconexión"
              onClick={() => setShowHostReconnectQr(false)}
              className="pixel-btn absolute top-3 right-3 z-10 bg-[#ff2e93] p-2 text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <JoinQrCard
              mode="host"
              code={snapshot.hostPin}
              size={220}
              subtitle="Escanea este QR para retomar el control de la partida"
            />
          </div>
        </div>
      )}
    </div>
  )
}
