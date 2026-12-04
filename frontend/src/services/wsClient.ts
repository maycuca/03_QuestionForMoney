import type { ConnectionState, WsServerMessage } from '../types/game'
import { withBase } from '../utils/basePath'

export interface WsClientCallbacks {
  onMessage: (message: WsServerMessage) => void
  onStateChange: (state: ConnectionState) => void
}

export class GameWsClient {
  private readonly pin: string
  private readonly token: string
  private readonly callbacks: WsClientCallbacks
  private socket: WebSocket | null = null
  private reconnectAttempt = 0
  private reconnectTimer: number | null = null
  private manuallyClosed = false

  constructor(pin: string, token: string, callbacks: WsClientCallbacks) {
    this.pin = pin.toUpperCase()
    this.token = token
    this.callbacks = callbacks
  }

  connect(): void {
    this.manuallyClosed = false
    this.openSocket()
  }

  send(type: string, payload: Record<string, unknown> = {}): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, payload }))
    }
  }

  disconnect(): void {
    this.manuallyClosed = true
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.socket) {
      this.socket.close()
      this.socket = null
    }
    this.callbacks.onStateChange('closed')
  }

  private openSocket(): void {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsPath = withBase(`/ws/rooms/${encodeURIComponent(this.pin)}`)
    const url = `${protocol}//${window.location.host}${wsPath}?token=${encodeURIComponent(
      this.token
    )}`

    this.callbacks.onStateChange(this.reconnectAttempt === 0 ? 'connecting' : 'reconnecting')
    const ws = new WebSocket(url)
    this.socket = ws

    ws.onopen = () => {
      this.reconnectAttempt = 0
      this.callbacks.onStateChange('connected')
    }

    ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(event.data) as WsServerMessage
        this.callbacks.onMessage(parsed)
      } catch {
        // Ignore malformed messages
      }
    }

    ws.onclose = (event: CloseEvent) => {
      this.socket = null
      if (this.manuallyClosed || event.code === 4001) {
        this.callbacks.onStateChange('closed')
        return
      }
      this.scheduleReconnect()
    }

    ws.onerror = () => {
      ws.close()
    }
  }

  private scheduleReconnect(): void {
    const delayMs = Math.min(5000, 600 * Math.pow(1.6, this.reconnectAttempt))
    this.reconnectAttempt += 1
    this.callbacks.onStateChange('reconnecting')
    this.reconnectTimer = window.setTimeout(() => {
      if (!this.manuallyClosed) {
        this.openSocket()
      }
    }, delayMs)
  }
}
