import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HomePage } from './HomePage'
import * as api from '../services/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof api>()
  return {
    ...actual,
    getSettings: vi.fn(),
    updateSettings: vi.fn(),
    createRoom: vi.fn(),
  }
})

describe('HomePage (Pantalla de Inicio TV)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    vi.mocked(api.getSettings).mockResolvedValue({
      maxPlayers: 10,
      answerTimeSeconds: 10,
      soundEnabled: true,
    })
  })

  it('muestra botones Comenzar y Ajustes, con 2..20 jugadores, tiempos 5/10/15s y toggle de sonido', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    vi.mocked(api.updateSettings).mockResolvedValue({
      maxPlayers: 11,
      answerTimeSeconds: 15,
      soundEnabled: false,
    })

    render(<HomePage onNavigate={onNavigate} />)

    expect(screen.getByRole('heading', { name: /PREGUNTAS POR DINERO/i })).toBeInTheDocument()
    expect(screen.queryByText(/JEOPARDY/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Comenzar/i })).toBeInTheDocument()
    const settingsBtn = screen.getByRole('button', { name: /Ajustes/i })
    expect(settingsBtn).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Entrar como Presentador/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Unirme como Jugador/i })).not.toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText(/Hasta 10 jugadores/i)).toBeInTheDocument()
      expect(screen.getByText(/10s por respuesta/i)).toBeInTheDocument()
      expect(screen.getByText(/Sonido ON/i)).toBeInTheDocument()
    })

    await user.click(settingsBtn)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByTestId('max-players-value')).toHaveTextContent('10')

    const timeRadios = screen.getAllByRole('radio')
    expect(timeRadios).toHaveLength(3)
    expect(timeRadios.map((el) => el.textContent)).toEqual(['5s', '10s', '15s'])

    const soundSwitch = screen.getByRole('switch', { name: /Efectos de sonido/i })
    expect(soundSwitch).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('button', { name: 'Aumentar número de jugadores' }))
    await user.click(screen.getByRole('radio', { name: '15s' }))
    await user.click(soundSwitch)
    expect(soundSwitch).toHaveAttribute('aria-checked', 'false')

    await user.click(screen.getByRole('button', { name: /Guardar ajustes/i }))

    await waitFor(() => {
      expect(api.updateSettings).toHaveBeenCalledWith({
        maxPlayers: 11,
        answerTimeSeconds: 15,
        soundEnabled: false,
      })
    })
  })

  it('al pulsar Comenzar crea sala y abre el Lobby TV (/tv/:pin)', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    vi.mocked(api.createRoom).mockResolvedValue({
      pin: 'PLY123',
      hostPin: 'HST456',
      role: 'DISPLAY',
      participantId: 'DISPLAY',
      token: 'tok-display',
      room: {} as never,
    })

    render(<HomePage onNavigate={onNavigate} />)
    await user.click(screen.getByRole('button', { name: /Comenzar/i }))

    await waitFor(() => {
      expect(api.createRoom).toHaveBeenCalledTimes(1)
      expect(onNavigate).toHaveBeenCalledWith('/tv/PLY123')
    })
  })
})
