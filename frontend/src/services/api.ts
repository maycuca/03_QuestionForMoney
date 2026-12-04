import type {
  ActorRole,
  BoardSummary,
  GameSettings,
  RoomAuthResponse,
  RoomSnapshot,
  SessionCredentials,
} from '../types/game'
import { withBase } from '../utils/basePath'

export class ApiError extends Error {
  code: string
  status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  })

  if (!response.ok) {
    let code = 'HTTP_ERROR'
    let message = 'Error de comunicación con el servidor.'
    try {
      const body = (await response.json()) as { code?: string; message?: string }
      if (body.code) code = body.code
      if (body.message) message = body.message
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(code, message, response.status)
  }

  return (await response.json()) as T
}

export function getSettings(): Promise<GameSettings> {
  return request<GameSettings>(withBase('/api/v1/settings'))
}

export function updateSettings(settings: GameSettings): Promise<GameSettings> {
  return request<GameSettings>(withBase('/api/v1/settings'), {
    method: 'PUT',
    body: JSON.stringify(settings),
  })
}

export function getBoards(): Promise<BoardSummary[]> {
  return request<BoardSummary[]>(withBase('/api/v1/boards'))
}

export function getNetworkInfo(): Promise<{ lanIp: string | null }> {
  return request<{ lanIp: string | null }>(withBase('/api/v1/network'))
}

export function createRoom(boardId?: string): Promise<RoomAuthResponse> {
  return request<RoomAuthResponse>(withBase('/api/v1/rooms'), {
    method: 'POST',
    body: JSON.stringify(boardId ? { boardId } : {}),
  })
}

export function joinHost(
  hostPin: string,
  displayName: string,
  reconnectToken?: string | null
): Promise<RoomAuthResponse> {
  const cleanCode = hostPin.trim().toUpperCase()
  return request<RoomAuthResponse>(
    withBase(`/api/v1/rooms/${encodeURIComponent(cleanCode)}/join-host`),
    {
      method: 'POST',
      body: JSON.stringify({
        displayName,
        reconnectToken: reconnectToken ?? undefined,
      }),
    }
  )
}

export function joinRoom(pin: string, displayName: string): Promise<RoomAuthResponse> {
  const cleanPin = pin.trim().toUpperCase()
  return request<RoomAuthResponse>(withBase(`/api/v1/rooms/${encodeURIComponent(cleanPin)}/join`), {
    method: 'POST',
    body: JSON.stringify({ displayName }),
  })
}

export function getRoomSnapshot(pin: string, token: string): Promise<RoomSnapshot> {
  const cleanPin = pin.trim().toUpperCase()
  return request<RoomSnapshot>(withBase(`/api/v1/rooms/${encodeURIComponent(cleanPin)}`), {
    headers: {
      'X-Participant-Token': token,
    },
  })
}

const SESSION_KEY_PREFIX = 'jeopardy_session_'
const LAST_HOST_SESSION_KEY = 'jeopardy_last_host_session'

export interface SavedHostSession extends SessionCredentials {
  hostPin?: string | null
  displayName?: string
}

function sessionKey(role: ActorRole, pin: string): string {
  return `${SESSION_KEY_PREFIX}${role}_${pin.toUpperCase()}`
}

export function saveSession(
  creds: SessionCredentials,
  extras?: { hostPin?: string | null; displayName?: string }
): void {
  const key = sessionKey(creds.role, creds.pin)
  const serialized = JSON.stringify(creds)
  sessionStorage.setItem(key, serialized)
  if (creds.role === 'HOST') {
    const hostRecord: SavedHostSession = {
      ...creds,
      hostPin: extras?.hostPin ?? null,
      displayName: extras?.displayName,
    }
    try {
      localStorage.setItem(key, JSON.stringify(hostRecord))
      localStorage.setItem(LAST_HOST_SESSION_KEY, JSON.stringify(hostRecord))
    } catch {
      // Ignore storage quota / private mode issues
    }
  }
}

export function loadSession(pin: string, role: ActorRole): SessionCredentials | null {
  const key = sessionKey(role, pin)
  const raw = sessionStorage.getItem(key) ?? (role === 'HOST' ? localStorage.getItem(key) : null)
  if (!raw) return null
  try {
    return JSON.parse(raw) as SessionCredentials
  } catch {
    return null
  }
}

export function loadLastHostSession(): SavedHostSession | null {
  try {
    const raw = localStorage.getItem(LAST_HOST_SESSION_KEY)
    if (!raw) return null
    return JSON.parse(raw) as SavedHostSession
  } catch {
    return null
  }
}

export function clearLastHostSession(): void {
  try {
    localStorage.removeItem(LAST_HOST_SESSION_KEY)
  } catch {
    // ignore
  }
}

export function clearSession(pin: string, role: ActorRole): void {
  const key = sessionKey(role, pin)
  sessionStorage.removeItem(key)
  if (role === 'HOST') {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
  }
}
