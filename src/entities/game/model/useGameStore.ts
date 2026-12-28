import { create } from 'zustand'

import { getCpuMove } from './ai'
import {
  canDropInColumn,
  createEmptyBoard,
  dropDisc,
  evaluateMove,
  getOpponent,
  isBoardFull,
} from './board'
import { CPU_MOVE_DELAY_MS, TURN_DURATION_SECONDS } from './constants'
import type {
  TBoard,
  TCell,
  TCpuDifficulty,
  TGameMode,
  TGameStatus,
  TLastMove,
  TPlayer,
} from './types'

export interface TGameStoreState {
  readonly activeGame: boolean
  readonly gameMode: TGameMode
  readonly cpuDifficulty: TCpuDifficulty
  readonly status: TGameStatus
  readonly starterUser: TPlayer
  readonly activeUser: TPlayer
  readonly isWin: boolean
  readonly isDeadend: boolean
  readonly isPaused: boolean
  readonly isCpuThinking: boolean
  readonly winnerUser: TPlayer | null
  readonly countWinsOneUser: number
  readonly countWinsTwoUser: number

  readonly board: TBoard
  readonly winnerCells: TCell[]
  readonly lastMove: TLastMove | null
  readonly moveCounter: number

  readonly valueMoveTimer: number
  readonly isGameRulesMode: boolean
  readonly isSoundEnabled: boolean
}

export interface TGameStoreActions {
  readonly startGame: (mode?: TGameMode) => void
  readonly playAgain: () => void
  readonly restartGame: () => void
  readonly pauseGame: () => void
  readonly continueGame: () => void
  readonly stopGame: () => void

  readonly move: (colIndex: number) => void
  readonly checkAccessMove: (colIndex: number) => boolean
  readonly checkCellIsWin: (colIndex: number, cellIndex: number) => boolean

  readonly setCpuDifficulty: (difficulty: TCpuDifficulty) => void
  readonly toggleGameRulesMode: () => void
  readonly toggleSound: () => void
}

export type TGameStore = TGameStoreState & TGameStoreActions

let moveIntervalId: ReturnType<typeof setInterval> | null = null
let cpuTimeoutId: ReturnType<typeof setTimeout> | null = null

const clearMoveTimer = () => {
  if (moveIntervalId !== null) {
    clearInterval(moveIntervalId)
    moveIntervalId = null
  }
}

const clearCpuTimeout = () => {
  if (cpuTimeoutId !== null) {
    clearTimeout(cpuTimeoutId)
    cpuTimeoutId = null
  }
}

const clearAllTimers = () => {
  clearMoveTimer()
  clearCpuTimeout()
}

const createInitialState = (): TGameStoreState => ({
  activeGame: false,
  gameMode: 'pvp',
  cpuDifficulty: 'medium',
  status: 'idle',
  starterUser: 'one',
  activeUser: 'one',
  isWin: false,
  isDeadend: false,
  isPaused: false,
  isCpuThinking: false,
  winnerUser: null,
  countWinsOneUser: 0,
  countWinsTwoUser: 0,

  board: createEmptyBoard(),
  winnerCells: [],
  lastMove: null,
  moveCounter: 0,

  valueMoveTimer: TURN_DURATION_SECONDS,
  isGameRulesMode: false,
  isSoundEnabled: true,
})

export const useGameStore = create<TGameStore>()((set, get) => {
  const startMoveTimer = () => {
    clearMoveTimer()
    moveIntervalId = setInterval(() => {
      const state = get()
      if (!state.activeGame || state.status !== 'playing') {
        clearMoveTimer()
        return
      }

      if (state.valueMoveTimer <= 1) {
        switchTurnOnTimeout()
        return
      }

      set({ valueMoveTimer: state.valueMoveTimer - 1 })
    }, 1000)
  }

  const switchTurnOnTimeout = () => {
    const state = get()
    if (!state.activeGame || state.status !== 'playing') {
      clearAllTimers()
      return
    }

    clearAllTimers()
    const nextUser = getOpponent(state.activeUser)
    set({
      activeUser: nextUser,
      valueMoveTimer: TURN_DURATION_SECONDS,
      isCpuThinking: false,
    })
    startMoveTimer()
    scheduleCpuMoveIfNeeded()
  }

  const executeMove = (colIndex: number) => {
    const state = get()
    if (!state.activeGame || state.status !== 'playing') return

    // Safeguard: if board is already full, mark draw immediately
    if (isBoardFull(state.board)) {
      clearAllTimers()
      set({
        status: 'draw',
        isWin: false,
        isDeadend: true,
        isCpuThinking: false,
        winnerUser: null,
        winnerCells: [],
      })
      return
    }

    const dropResult = dropDisc(state.board, colIndex, state.activeUser)
    if (!dropResult) return

    const { board: nextBoard, rowIndex } = dropResult
    const nextMoveId = state.moveCounter + 1
    const lastMove: TLastMove = {
      id: nextMoveId,
      colIndex,
      rowIndex,
      player: state.activeUser,
    }

    const evaluation = evaluateMove(nextBoard, colIndex, rowIndex, state.activeUser)

    if (evaluation.status === 'won') {
      clearAllTimers()
      set({
        board: nextBoard,
        lastMove,
        moveCounter: nextMoveId,
        status: 'won',
        isWin: true,
        isDeadend: false,
        isCpuThinking: false,
        winnerUser: state.activeUser,
        winnerCells: evaluation.winnerCells,
        countWinsOneUser:
          state.activeUser === 'one' ? state.countWinsOneUser + 1 : state.countWinsOneUser,
        countWinsTwoUser:
          state.activeUser === 'two' ? state.countWinsTwoUser + 1 : state.countWinsTwoUser,
      })
      return
    }

    if (evaluation.status === 'draw') {
      clearAllTimers()
      set({
        board: nextBoard,
        lastMove,
        moveCounter: nextMoveId,
        status: 'draw',
        isWin: false,
        isDeadend: true,
        isCpuThinking: false,
        winnerUser: null,
        winnerCells: [],
      })
      return
    }

    const nextUser = getOpponent(state.activeUser)
    set({
      board: nextBoard,
      lastMove,
      moveCounter: nextMoveId,
      activeUser: nextUser,
      valueMoveTimer: TURN_DURATION_SECONDS,
      isCpuThinking: false,
    })

    startMoveTimer()
    scheduleCpuMoveIfNeeded()
  }

  const scheduleCpuMoveIfNeeded = () => {
    clearCpuTimeout()
    const state = get()
    if (
      !state.activeGame ||
      state.status !== 'playing' ||
      state.gameMode !== 'cpu' ||
      state.activeUser !== 'two'
    ) {
      return
    }

    if (isBoardFull(state.board)) {
      clearAllTimers()
      set({
        status: 'draw',
        isWin: false,
        isDeadend: true,
        isCpuThinking: false,
        winnerUser: null,
        winnerCells: [],
      })
      return
    }

    set({ isCpuThinking: true })

    cpuTimeoutId = setTimeout(() => {
      cpuTimeoutId = null
      const latest = get()
      if (
        !latest.activeGame ||
        latest.status !== 'playing' ||
        latest.gameMode !== 'cpu' ||
        latest.activeUser !== 'two'
      ) {
        return
      }

      const cpuCol = getCpuMove(latest.board, 'two', latest.cpuDifficulty)
      if (cpuCol === null) {
        clearAllTimers()
        set({
          status: 'draw',
          isWin: false,
          isDeadend: true,
          isCpuThinking: false,
          winnerUser: null,
          winnerCells: [],
        })
        return
      }

      executeMove(cpuCol)
    }, CPU_MOVE_DELAY_MS)
  }

  const startRound = (starter: TPlayer) => {
    clearAllTimers()
    set({
      status: 'playing',
      starterUser: starter,
      activeUser: starter,
      isWin: false,
      isDeadend: false,
      isPaused: false,
      isCpuThinking: false,
      winnerUser: null,
      winnerCells: [],
      board: createEmptyBoard(),
      lastMove: null,
      valueMoveTimer: TURN_DURATION_SECONDS,
    })
    startMoveTimer()
    scheduleCpuMoveIfNeeded()
  }

  return {
    ...createInitialState(),

    startGame: (mode) => {
      clearAllTimers()
      const nextMode = mode ?? get().gameMode
      set({
        activeGame: true,
        isGameRulesMode: false,
        gameMode: nextMode,
        countWinsOneUser: 0,
        countWinsTwoUser: 0,
      })
      startRound('one')
    },

    playAgain: () => {
      const nextStarter = getOpponent(get().starterUser)
      startRound(nextStarter)
    },

    restartGame: () => {
      const state = get()
      if (state.status === 'won' || state.status === 'draw') {
        const nextStarter = getOpponent(state.starterUser)
        startRound(nextStarter)
        return
      }
      startRound(state.starterUser)
    },

    pauseGame: () => {
      const state = get()
      if (!state.activeGame || state.status !== 'playing') return
      clearAllTimers()
      set({
        status: 'paused',
        isPaused: true,
        isCpuThinking: false,
      })
    },

    continueGame: () => {
      const state = get()
      if (!state.activeGame || state.status !== 'paused') return
      set({
        status: 'playing',
        isPaused: false,
      })
      startMoveTimer()
      scheduleCpuMoveIfNeeded()
    },

    stopGame: () => {
      clearAllTimers()
      const { cpuDifficulty, isSoundEnabled } = get()
      set({
        ...createInitialState(),
        cpuDifficulty,
        isSoundEnabled,
      })
    },

    move: (colIndex) => {
      const state = get()
      if (!state.activeGame || state.status !== 'playing') return
      if (state.gameMode === 'cpu' && state.activeUser === 'two') return
      executeMove(colIndex)
    },

    checkAccessMove: (colIndex) => canDropInColumn(get().board, colIndex),

    checkCellIsWin: (colIndex, cellIndex) =>
      get().winnerCells.some(
        (cell) => cell.colIndex === colIndex && cell.cellIndex === cellIndex,
      ),

    setCpuDifficulty: (difficulty) => {
      set({ cpuDifficulty: difficulty })
    },

    toggleGameRulesMode: () => {
      set((state) => ({ isGameRulesMode: !state.isGameRulesMode }))
    },

    toggleSound: () => {
      set((state) => ({ isSoundEnabled: !state.isSoundEnabled }))
    },
  }
})

/** Alias kept for backwards compatibility */
export const useGameState = useGameStore

/** Internal helper for tests to ensure no lingering timers between test runs */
export const resetGameStoreForTests = () => {
  clearAllTimers()
  useGameStore.setState(createInitialState())
}
