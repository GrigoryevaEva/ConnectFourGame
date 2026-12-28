import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'

import { App } from '../../app/App'
import { CPU_MOVE_DELAY_MS, resetGameStoreForTests, useGameStore } from '../../entities/game'

describe('Connect Four UI integration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetGameStoreForTests()
  })

  afterEach(() => {
    resetGameStoreForTests()
    vi.useRealTimers()
  })

  it('renders menu with PLAY VS CPU, difficulty selector, PLAY VS PLAYER, and GAME RULES', () => {
    render(<App />)

    expect(screen.getByText('PLAY VS CPU')).toBeInTheDocument()
    expect(screen.getByText('PLAY VS PLAYER')).toBeInTheDocument()
    expect(screen.getByText('GAME RULES')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EASY' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'MEDIUM' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'HARD' })).toBeInTheDocument()
  })

  it('starts CPU game with selected difficulty and lets CPU respond automatically', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'HARD' }))
    fireEvent.click(screen.getByText('PLAY VS CPU'))

    expect(screen.getByText('VS CPU · HARD')).toBeInTheDocument()
    expect(screen.getByText('YOU')).toBeInTheDocument()
    expect(screen.getByText('CPU')).toBeInTheDocument()
    expect(screen.getByText('YOUR TURN')).toBeInTheDocument()

    // Drop disc in column 4 (index 3)
    fireEvent.click(screen.getByRole('button', { name: 'Column 4' }))
    expect(screen.getByText('THINKING...')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(CPU_MOVE_DELAY_MS + 50)
    })

    expect(screen.getByText('YOUR TURN')).toBeInTheDocument()
    expect(screen.getAllByAltText('Red disc')).toHaveLength(1)
    expect(screen.getAllByAltText('Yellow disc')).toHaveLength(1)
  })

  it('displays DRAW banner when no valid moves remain (deadend)', () => {
    render(<App />)
    fireEvent.click(screen.getByText('PLAY VS PLAYER'))

    const almostFull = [
      ['one', 'two', 'one', 'two', 'one', 'two'],
      ['one', 'two', 'one', 'two', 'one', 'two'],
      ['two', 'one', 'two', 'one', 'two', 'one'],
      ['two', 'one', 'two', 'one', 'two', 'one'],
      ['one', 'two', 'one', 'two', 'one', 'two'],
      ['one', 'two', 'one', 'two', 'one', 'two'],
      [null, 'one', 'two', 'one', 'two', 'one'],
    ] as const

    act(() => {
      useGameStore.setState({
        board: almostFull.map((col) => [...col]),
        activeUser: 'two',
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Column 7' }))

    expect(screen.getByText('NO MOVES LEFT')).toBeInTheDocument()
    expect(screen.getByText('DRAW')).toBeInTheDocument()
    expect(screen.getByText('PLAY AGAIN')).toBeInTheDocument()
  })

  it('opens and closes PauseModal via MENU button and Escape key', () => {
    render(<App />)
    fireEvent.click(screen.getByText('PLAY VS PLAYER'))

    fireEvent.click(screen.getByText('MENU'))
    expect(screen.getByRole('dialog', { name: 'Pause menu' })).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Pause menu' })).not.toBeInTheDocument()
  })
})
