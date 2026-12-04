import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BuzzerButton } from './BuzzerButton'
import type { ActiveClueView } from '../types/game'

const baseClue: ActiveClueView = {
  id: 'c1',
  categoryName: 'Ciencia',
  points: 5,
  questionText: 'Planeta rojo',
  correctAnswer: null,
  activeBuzzerPlayerId: null,
  activeBuzzerPlayerName: null,
  answerDeadlineEpochMs: null,
  attemptedPlayerIds: [],
  winnerPlayerId: null,
}

describe('BuzzerButton', () => {
  it('está deshabilitado en CLUE_REVEALED y habilitado en BUZZER_OPEN', async () => {
    const user = userEvent.setup()
    const onBuzz = vi.fn()

    const { rerender } = render(
      <BuzzerButton status="CLUE_REVEALED" activeClue={baseClue} playerId="p1" onBuzz={onBuzz} />
    )
    expect(screen.getByTestId('buzzer-button')).toBeDisabled()

    rerender(<BuzzerButton status="BUZZER_OPEN" activeClue={baseClue} playerId="p1" onBuzz={onBuzz} />)
    const btn = screen.getByTestId('buzzer-button')
    expect(btn).toBeEnabled()
    await user.click(btn)
    expect(onBuzz).toHaveBeenCalledTimes(1)
  })

  it('bloquea al jugador si ya intentó la pista durante el rebote', () => {
    render(
      <BuzzerButton
        status="BUZZER_OPEN"
        activeClue={{ ...baseClue, attemptedPlayerIds: ['p1'] }}
        playerId="p1"
        onBuzz={vi.fn()}
      />
    )
    const btn = screen.getByTestId('buzzer-button')
    expect(btn).toBeDisabled()
    expect(btn).toHaveTextContent(/YA INTENTASTE ESTA PISTA/i)
  })
})
