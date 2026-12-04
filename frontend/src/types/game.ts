export type ActorRole = 'DISPLAY' | 'HOST' | 'PLAYER'

export type RoomStatus =
  | 'LOBBY'
  | 'BOARD_SELECTION'
  | 'CLUE_REVEALED'
  | 'BUZZER_OPEN'
  | 'PLAYER_ANSWERING'
  | 'CLUE_RESOLVED'
  | 'FINISHED'

export interface GameSettings {
  maxPlayers: number
  answerTimeSeconds: number
  soundEnabled: boolean
}

export interface BoardSummary {
  id: string
  title: string
  description: string
  categoryCount: number
  clueCount: number
}

export interface HostView {
  id: string
  displayName: string
  connected: boolean
}

export interface ClueCellView {
  id: string
  points: number
  answered: boolean
  winnerPlayerId: string | null
}

export interface CategoryView {
  id: string
  name: string
  position: number
  clues: ClueCellView[]
}

export interface BoardView {
  id: string
  title: string
  description: string
  categories: CategoryView[]
}

export interface PlayerView {
  id: string
  displayName: string
  score: number
  connected: boolean
}

export interface ActiveClueView {
  id: string
  categoryName: string
  points: number
  questionText: string
  correctAnswer: string | null
  activeBuzzerPlayerId: string | null
  activeBuzzerPlayerName: string | null
  answerDeadlineEpochMs: number | null
  attemptedPlayerIds: string[]
  winnerPlayerId: string | null
}

export interface RoomSnapshot {
  pin: string
  hostPin: string | null
  status: RoomStatus
  viewerRole: ActorRole
  viewerParticipantId: string
  host: HostView | null
  maxPlayers: number
  answerTimeSeconds: number
  soundEnabled: boolean
  serverTimeEpochMs: number
  lastEventNote: string | null
  board: BoardView
  players: PlayerView[]
  activeClue: ActiveClueView | null
  remainingClues: number
}

export interface RoomAuthResponse {
  pin: string
  hostPin: string | null
  role: ActorRole
  participantId: string
  token: string
  room: RoomSnapshot
}

export interface SessionCredentials {
  pin: string
  role: ActorRole
  participantId: string
  token: string
}

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'closed'

export type WsServerMessage =
  | { type: 'ROOM_SNAPSHOT'; payload: RoomSnapshot }
  | {
      type: 'BUZZ_WON'
      payload: {
        playerId: string
        displayName: string
        clueId: string
        answerDeadlineEpochMs: number
      }
    }
  | {
      type: 'ANSWER_TIMEOUT'
      payload: {
        playerId: string
        displayName: string
        clueId: string
      }
    }
  | {
      type: 'ERROR'
      payload: {
        code: string
        message: string
      }
    }
