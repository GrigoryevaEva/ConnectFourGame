import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CPU_MOVE_DELAY_MS, TURN_DURATION_SECONDS } from './constants'
import { resetGameStoreForTests, useGameStore } from './useGameStore'

describe('useGameStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetGameStoreForTests()
  })

  afterEach(() => {
    resetGameStoreForTests()
    vi.useRealTimers()
  })

  it('plays a complete PvP round to a win, updates score, and alternates starter on playAgain', () => {
    const store = useGameStore.getState()
    store.startGame('pvp')

    expect(useGameStore.getState().activeGame).toBe(true)
    expect(useGameStore.getState().status).toBe('playing')
    expect(useGameStore.getState().activeUser).toBe('one')

    // Player 1 stacks column 0, Player 2 stacks column 1
    useGameStore.getState().move(0) // p1
    useGameStore.getState().move(1) // p2
    useGameStore.getState().move(0) // p1
    useGameStore.getState().move(1) // p2
    useGameStore.getState().move(0) // p1
    useGameStore.getState().move(1) // p2
    useGameStore.getState().move(0) // p1 wins!

    const wonState = useGameStore.getState()
    expect(wonState.status).toBe('won')
    expect(wonState.isWin).toBe(true)
    expect(wonState.isDeadend).toBe(false)
    expect(wonState.winnerUser).toBe('one')
    expect(wonState.winnerCells).toHaveLength(4)
    expect(wonState.countWinsOneUser).toBe(1)
    expect(wonState.countWinsTwoUser).toBe(0)

    // Further moves after win are ignored
    useGameStore.getState().move(2)
    expect(useGameStore.getState().board[2][5]).toBeNull()

    // Play again alternates starter to player two while preserving scores
    useGameStore.getState().playAgain()
    const nextRound = useGameStore.getState()
    expect(nextRound.status).toBe('playing')
    expect(nextRound.activeUser).toBe('two')
    expect(nextRound.starterUser).toBe('two')
    expect(nextRound.countWinsOneUser).toBe(1)
    expect(nextRound.board[0][5]).toBeNull()
  })

  it('detects deadend (draw) immediately on the 42nd non-winning move and stops the timer', () => {
    useGameStore.getState().startGame('pvp')

    // Set up a 41-disc board with no winner and only (col 6, row 0) open
    const almostFull = [
      ['one', 'two', 'one', 'two', 'one', 'two'],
      ['one', 'two', 'one', 'two', 'one', 'two'],
      ['two', 'one', 'two', 'one', 'two', 'one'],
      ['two', 'one', 'two', 'one', 'two', 'one'],
      ['one', 'two', 'one', 'two', 'one', 'two'],
      ['one', 'two', 'one', 'two', 'one', 'two'],
      [null, 'one', 'two', 'one', 'two', 'one'],
    ] as const

    useGameStore.setState({
      board: almostFull.map((col) => [...col]),
      activeUser: 'two',
    })

    useGameStore.getState().move(6)

    const state = useGameStore.getState()
    expect(state.status).toBe('draw')
    expect(state.isDeadend).toBe(true)
    expect(state.isWin).toBe(false)
    expect(state.winnerUser).toBeNull()

    // Timer must be stopped after draw
    const timerAfterDraw = state.valueMoveTimer
    vi.advanceTimersByTime(5000)
    expect(useGameStore.getState().valueMoveTimer).toBe(timerAfterDraw)
  })

  it('handles PvCPU mode: blocks human input on CPU turn and automatically makes a CPU move', () => {
    useGameStore.getState().setCpuDifficulty('medium')
    useGameStore.getState().startGame('cpu')

    expect(useGameStore.getState().gameMode).toBe('cpu')
    expect(useGameStore.getState().activeUser).toBe('one')

    // Human plays column 3
    useGameStore.getState().move(3)
    expect(useGameStore.getState().activeUser).toBe('two')
    expect(useGameStore.getState().isCpuThinking).toBe(true)

    // Human tries to play during CPU turn -> ignored
    useGameStore.getState().move(0)
    expect(useGameStore.getState().board[0][5]).toBeNull()

    // Advance past CPU thinking delay -> CPU makes a move and returns turn to human
    vi.advanceTimersByTime(CPU_MOVE_DELAY_MS + 10)
    const afterCpu = useGameStore.getState()
    expect(afterCpu.activeUser).toBe('one')
    expect(afterCpu.isCpuThinking).toBe(false)

    // Count discs on board: 1 human + 1 CPU = 2
    const discCount = afterCpu.board.flat().filter(Boolean).length
    expect(discCount).toBe(2)
  })

  it('ticks turn timer down, pauses without losing remaining time, and switches turn on timeout', () => {
    useGameStore.getState().startGame('pvp')
    expect(useGameStore.getState().valueMoveTimer).toBe(TURN_DURATION_SECONDS)

    vi.advanceTimersByTime(5000)
    expect(useGameStore.getState().valueMoveTimer).toBe(TURN_DURATION_SECONDS - 5)

    // Pause preserves remaining time
    useGameStore.getState().pauseGame()
    vi.advanceTimersByTime(10000)
    expect(useGameStore.getState().valueMoveTimer).toBe(TURN_DURATION_SECONDS - 5)
    expect(useGameStore.getState().status).toBe('paused')

    // Continue resumes countdown and switches turn at 0
    useGameStore.getState().continueGame()
    vi.advanceTimersByTime((TURN_DURATION_SECONDS - 5) * 1000)
    expect(useGameStore.getState().activeUser).toBe('two')
    expect(useGameStore.getState().valueMoveTimer).toBe(TURN_DURATION_SECONDS)
  })

  it('cancels pending CPU move when paused and resumes it when continued', () => {
    useGameStore.getState().startGame('cpu')
    useGameStore.getState().move(3)
    expect(useGameStore.getState().isCpuThinking).toBe(true)

    useGameStore.getState().pauseGame()
    vi.advanceTimersByTime(CPU_MOVE_DELAY_MS * 3)
    // CPU must NOT have moved while paused
    expect(useGameStore.getState().board.flat().filter(Boolean).length).toBe(1)

    useGameStore.getState().continueGame()
    vi.advanceTimersByTime(CPU_MOVE_DELAY_MS + 10)
    expect(useGameStore.getState().board.flat().filter(Boolean).length).toBe(2)
    expect(useGameStore.getState().activeUser).toBe('one')
  })

  it('resets scores, board, and active player on stopGame', () => {
    useGameStore.getState().startGame('pvp')
    useGameStore.getState().move(0)
    useGameStore.getState().stopGame()

    const state = useGameStore.getState()
    expect(state.activeGame).toBe(false)
    expect(state.status).toBe('idle')
    expect(state.activeUser).toBe('one')
    expect(state.countWinsOneUser).toBe(0)
    expect(state.countWinsTwoUser).toBe(0)
    expect(state.board.flat().every((cell) => cell === null)).toBe(true)
  })
})
