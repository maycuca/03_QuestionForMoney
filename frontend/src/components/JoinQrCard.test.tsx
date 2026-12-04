import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildJoinUrl, JoinQrCard } from './JoinQrCard'
import { BASE_PATH } from '../utils/basePath'
import * as api from '../services/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof api>()
  return {
    ...actual,
    getNetworkInfo: vi.fn(),
  }
})

describe('JoinQrCard (QR Presentador y QR Jugadores)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getNetworkInfo).mockResolvedValue({ lanIp: '192.168.68.105' })
  })

  it('construye URLs distintas para Presentador (/join/host) y Jugadores (/join) usando IP LAN', () => {
    const loc = {
      protocol: 'http:',
      hostname: 'localhost',
      port: '5173',
      origin: 'http://localhost:5173',
    }
    expect(buildJoinUrl('host', 'h4k9p2', loc, '192.168.68.105', '/questionsForMoney')).toBe(
      'http://192.168.68.105:5173/questionsForMoney/join/host?code=H4K9P2'
    )
    expect(buildJoinUrl('player', 'm7r2x8', loc, '192.168.68.105', '/questionsForMoney')).toBe(
      'http://192.168.68.105:5173/questionsForMoney/join?pin=M7R2X8'
    )
  })

  it('renderiza QR de Presentador y QR de Jugadores con sus códigos respectivos', async () => {
    render(
      <>
        <JoinQrCard mode="host" code="H4K9P2" />
        <JoinQrCard mode="player" code="M7R2X8" />
      </>
    )

    expect(screen.getByTestId('join-qr-card-host')).toBeInTheDocument()
    expect(screen.getByTestId('join-code-host')).toHaveTextContent('H4K9P2')
    expect(screen.getByTestId('join-qr-card-player')).toBeInTheDocument()
    expect(screen.getByTestId('join-code-player')).toHaveTextContent('M7R2X8')

    await waitFor(() => {
      expect(screen.getByTestId('join-qr-url-host')).toHaveTextContent(`${BASE_PATH}/join/host?code=H4K9P2`)
      expect(screen.getByTestId('join-qr-url-player')).toHaveTextContent(`${BASE_PATH}/join?pin=M7R2X8`)
    })
  })
})
