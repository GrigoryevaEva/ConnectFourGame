export { useGameStore, useGameState, resetGameStoreForTests } from './model/useGameStore'
export type { TGameStore, TGameStoreState, TGameStoreActions } from './model/useGameStore'
export {
  BOARD_COLS,
  BOARD_ROWS,
  WIN_LENGTH,
  TOTAL_CELLS,
  TURN_DURATION_SECONDS,
  URGENT_TIME_THRESHOLD,
  CPU_MOVE_DELAY_MS,
} from './model/constants'
export {
  createEmptyBoard,
  getOpponent,
  isValidColumn,
  getDropRow,
  canDropInColumn,
  getAvailableColumns,
  isBoardFull,
  dropDisc,
  findWinningCells,
  evaluateMove,
} from './model/board'
export { getCpuMove } from './model/ai'
export type {
  TPlayer,
  TUsers,
  TGameMode,
  TCpuDifficulty,
  TGameStatus,
  TCellValue,
  TBoard,
  TCell,
  TLastMove,
  TDropResult,
  TMoveEvaluation,
} from './model/types'
