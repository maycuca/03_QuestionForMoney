import { Zap } from 'lucide-react'
import type { ActiveClueView, RoomStatus } from '../types/game'

interface BuzzerButtonProps {
  status: RoomStatus
  activeClue: ActiveClueView
  playerId: string
  onBuzz: () => void
}

export function BuzzerButton({ status, activeClue, playerId, onBuzz }: BuzzerButtonProps) {
  const alreadyAttempted = activeClue.attemptedPlayerIds.includes(playerId)
  const isMyTurn = status === 'PLAYER_ANSWERING' && activeClue.activeBuzzerPlayerId === playerId
  const canBuzz = status === 'BUZZER_OPEN' && !alreadyAttempted

  let label = 'ESPERA AL PRESENTADOR'
  let sublabel = 'El buzzer se abrirá al terminar de leer'
  let styleClass = 'pixel-panel bg-[#211540] text-purple-300/70 cursor-not-allowed'

  if (canBuzz) {
    label = '¡BUZZER!'
    sublabel = '¡PRESIONA AHORA PARA RESPONDER!'
    styleClass =
      'pixel-btn bg-[#ff2e93] text-white cursor-pointer animate-pulse ring-4 ring-[#ffd93d]'
  } else if (isMyTurn) {
    label = '¡ES TU TURNO!'
    sublabel = 'Responde en voz alta antes de que acabe el reloj'
    styleClass = 'pixel-panel-green bg-[#39ff88] text-[#14082b] cursor-default'
  } else if (status === 'PLAYER_ANSWERING') {
    label = `RESPONDE ${activeClue.activeBuzzerPlayerName ?? 'OTRO JUGADOR'}`
    sublabel = 'Prepárate por si hay rebote'
    styleClass = 'pixel-panel-cyan bg-[#142352] text-[#00f0ff] cursor-not-allowed'
  } else if (alreadyAttempted && status === 'BUZZER_OPEN') {
    label = 'YA INTENTASTE ESTA PISTA'
    sublabel = 'Espera la siguiente pregunta'
    styleClass = 'pixel-panel-pink bg-[#3b0c22] text-rose-200 cursor-not-allowed'
  } else if (status === 'CLUE_RESOLVED') {
    label = 'PREGUNTA RESUELTA'
    sublabel = 'Volviendo al tablero...'
    styleClass = 'pixel-panel bg-[#1c0d3f] text-purple-200 cursor-not-allowed'
  }

  return (
    <button
      type="button"
      data-testid="buzzer-button"
      disabled={!canBuzz}
      onClick={onBuzz}
      className={`flex min-h-36 w-full touch-manipulation select-none flex-col items-center justify-center px-5 py-8 text-center sm:min-h-48 sm:px-6 sm:py-12 ${styleClass}`}
    >
      <Zap className={`mb-2 h-10 w-10 sm:mb-3 sm:h-12 sm:w-12 ${canBuzz ? 'text-[#ffd93d]' : ''}`} />
      <span className="font-pixel text-lg leading-snug sm:text-2xl">{label}</span>
      <span className="mt-2 font-arcade text-xs font-bold sm:text-sm">{sublabel}</span>
    </button>
  )
}
