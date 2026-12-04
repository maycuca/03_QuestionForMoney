import { useCallback, useEffect, useRef, useState } from 'react'
import { getRoomSnapshot, loadSession } from '../services/api'
import { GameWsClient } from '../services/wsClient'
import type { ActorRole, ConnectionState, RoomSnapshot, WsServerMessage } from '../types/game'
import {
  playBuzzWon,
  playBuzzerOpen,
  playClueReveal,
  playCorrect,
  playGameFinished,
  playGameStart,
  playIncorrect,
  playTimeout,
  registerAudioUnlock,
  unlockAudio,
} from '../utils/sound'

export interface UseGameRoomResult {
  snapshot: RoomSnapshot | null
  connectionState: ConnectionState
  clockOffsetMs: number
  error: string | null
  bannerMessage: string | null
  loading: boolean
  clearError: () => void
  actions: {
    startGame: () => void
    selectClue: (clueId: string) => void
    openBuzzer: () => void
    buzz: () => void
    judgeAnswer: (correct: boolean) => void
    closeClue: () => void
    returnToBoard: () => void
    adjustScore: (playerId: string, delta: number) => void
    endGame: () => void
  }
}

export function useGameRoom(pin: string, role: ActorRole): UseGameRoomResult {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting')
  const [clockOffsetMs, setClockOffsetMs] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [bannerMessage, setBannerMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const wsRef = useRef<GameWsClient | null>(null)
  const prevSnapRef = useRef<RoomSnapshot | null>(null)
  const lastTimeoutAtRef = useRef<number>(0)

  useEffect(() => {
    registerAudioUnlock()
  }, [])

  useEffect(() => {
    const session = loadSession(pin, role)
    if (!session) {
      setError('No se encontró una sesión activa para esta sala.')
      setLoading(false)
      setConnectionState('closed')
      return
    }

    let cancelled = false

    const applySnapshot = (nextSnap: RoomSnapshot, fromRealtime: boolean) => {
      const prev = prevSnapRef.current
      prevSnapRef.current = nextSnap
      setSnapshot(nextSnap)
      setClockOffsetMs(nextSnap.serverTimeEpochMs - Date.now())

      if (!fromRealtime || !prev || !nextSnap.soundEnabled) {
        return
      }

      if (prev.status === 'LOBBY' && nextSnap.status === 'BOARD_SELECTION') {
        playGameStart(true)
      } else if (prev.status !== 'CLUE_REVEALED' && nextSnap.status === 'CLUE_REVEALED') {
        playClueReveal(true)
      } else if (prev.status === 'CLUE_REVEALED' && nextSnap.status === 'BUZZER_OPEN') {
        playBuzzerOpen(true)
      } else if (prev.status === 'PLAYER_ANSWERING' && nextSnap.status === 'CLUE_RESOLVED') {
        const justTimedOut = Date.now() - lastTimeoutAtRef.current < 1200
        if (nextSnap.activeClue?.winnerPlayerId) {
          playCorrect(true)
        } else if (!justTimedOut) {
          playIncorrect(true)
        }
      } else if (prev.status === 'PLAYER_ANSWERING' && nextSnap.status === 'BUZZER_OPEN') {
        const justTimedOut = Date.now() - lastTimeoutAtRef.current < 1200
        if (!justTimedOut) {
          playIncorrect(true)
        }
      } else if (prev.status !== 'FINISHED' && nextSnap.status === 'FINISHED') {
        playGameFinished(true)
      }
    }

    getRoomSnapshot(pin, session.token)
      .then((initial) => {
        if (cancelled) return
        applySnapshot(initial, false)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : 'No se pudo cargar la sala.'
        setError(msg)
        setLoading(false)
      })

    const client = new GameWsClient(pin, session.token, {
      onStateChange: (state) => {
        if (!cancelled) setConnectionState(state)
      },
      onMessage: (message: WsServerMessage) => {
        if (cancelled) return
        const soundOn = prevSnapRef.current?.soundEnabled ?? true
        switch (message.type) {
          case 'ROOM_SNAPSHOT':
            applySnapshot(message.payload, true)
            setError(null)
            break
          case 'BUZZ_WON':
            playBuzzWon(soundOn)
            setBannerMessage(`¡${message.payload.displayName} presionó el buzzer primero!`)
            break
          case 'ANSWER_TIMEOUT':
            lastTimeoutAtRef.current = Date.now()
            playTimeout(soundOn)
            setBannerMessage(`¡Tiempo agotado para ${message.payload.displayName}!`)
            break
          case 'ERROR':
            setError(message.payload.message)
            break
        }
      },
    })

    wsRef.current = client
    client.connect()

    return () => {
      cancelled = true
      client.disconnect()
      wsRef.current = null
    }
  }, [pin, role])

  const send = useCallback((type: string, payload: Record<string, unknown> = {}) => {
    unlockAudio()
    setError(null)
    wsRef.current?.send(type, payload)
  }, [])

  return {
    snapshot,
    connectionState,
    clockOffsetMs,
    error,
    bannerMessage,
    loading,
    clearError: () => setError(null),
    actions: {
      startGame: () => send('START_GAME'),
      selectClue: (clueId: string) => send('SELECT_CLUE', { clueId }),
      openBuzzer: () => send('OPEN_BUZZER'),
      buzz: () => send('BUZZ'),
      judgeAnswer: (correct: boolean) => send('JUDGE_ANSWER', { correct }),
      closeClue: () => send('CLOSE_CLUE'),
      returnToBoard: () => send('RETURN_TO_BOARD'),
      adjustScore: (playerId: string, delta: number) => send('ADJUST_SCORE', { playerId, delta }),
      endGame: () => send('END_GAME'),
    },
  }
}
