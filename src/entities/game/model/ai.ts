import { BOARD_COLS, BOARD_ROWS, WIN_LENGTH } from './constants'
import { findWinningCells, getAvailableColumns, getDropRow, getOpponent } from './board'
import type { TBoard, TCellValue, TCpuDifficulty, TPlayer } from './types'

const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6]
const WIN_SCORE = 1_000_000

const cloneMutableBoard = (board: TBoard): TCellValue[][] =>
  board.map((col) => [...col])

const getMutableDropRow = (board: TCellValue[][], colIndex: number): number => {
  const column = board[colIndex]
  for (let row = BOARD_ROWS - 1; row >= 0; row -= 1) {
    if (column[row] === null) return row
  }
  return -1
}

const getOrderedAvailableColumns = (board: TCellValue[][]): number[] => {
  const cols: number[] = []
  for (const col of COLUMN_ORDER) {
    if (board[col][0] === null) {
      cols.push(col)
    }
  }
  return cols
}

const scoreWindow = (
  window: readonly TCellValue[],
  aiPlayer: TPlayer,
  humanPlayer: TPlayer,
): number => {
  let aiCount = 0
  let humanCount = 0
  let emptyCount = 0

  for (const cell of window) {
    if (cell === aiPlayer) aiCount += 1
    else if (cell === humanPlayer) humanCount += 1
    else emptyCount += 1
  }

  if (aiCount === 4) return 10_000
  if (aiCount === 3 && emptyCount === 1) return 12
  if (aiCount === 2 && emptyCount === 2) return 3

  if (humanCount === 3 && emptyCount === 1) return -15
  if (humanCount === 2 && emptyCount === 2) return -3

  return 0
}

const evaluateBoardHeuristic = (board: TCellValue[][], aiPlayer: TPlayer): number => {
  const humanPlayer = getOpponent(aiPlayer)
  let score = 0

  // Center column control
  const centerCol = Math.floor(BOARD_COLS / 2)
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    if (board[centerCol][row] === aiPlayer) score += 4
    else if (board[centerCol][row] === humanPlayer) score -= 2
  }

  // Horizontal windows
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col <= BOARD_COLS - WIN_LENGTH; col += 1) {
      score += scoreWindow(
        [board[col][row], board[col + 1][row], board[col + 2][row], board[col + 3][row]],
        aiPlayer,
        humanPlayer,
      )
    }
  }

  // Vertical windows
  for (let col = 0; col < BOARD_COLS; col += 1) {
    for (let row = 0; row <= BOARD_ROWS - WIN_LENGTH; row += 1) {
      score += scoreWindow(
        [board[col][row], board[col][row + 1], board[col][row + 2], board[col][row + 3]],
        aiPlayer,
        humanPlayer,
      )
    }
  }

  // Positive-slope diagonals (down-right)
  for (let col = 0; col <= BOARD_COLS - WIN_LENGTH; col += 1) {
    for (let row = 0; row <= BOARD_ROWS - WIN_LENGTH; row += 1) {
      score += scoreWindow(
        [
          board[col][row],
          board[col + 1][row + 1],
          board[col + 2][row + 2],
          board[col + 3][row + 3],
        ],
        aiPlayer,
        humanPlayer,
      )
    }
  }

  // Negative-slope diagonals (up-right)
  for (let col = 0; col <= BOARD_COLS - WIN_LENGTH; col += 1) {
    for (let row = WIN_LENGTH - 1; row < BOARD_ROWS; row += 1) {
      score += scoreWindow(
        [
          board[col][row],
          board[col + 1][row - 1],
          board[col + 2][row - 2],
          board[col + 3][row - 3],
        ],
        aiPlayer,
        humanPlayer,
      )
    }
  }

  return score
}

const findImmediateWinningColumn = (board: TBoard, player: TPlayer): number | null => {
  const workBoard = cloneMutableBoard(board)
  for (const col of COLUMN_ORDER) {
    const row = getMutableDropRow(workBoard, col)
    if (row === -1) continue
    workBoard[col][row] = player
    const isWin = findWinningCells(workBoard, col, row, player).length >= WIN_LENGTH
    workBoard[col][row] = null
    if (isWin) return col
  }
  return null
}

const minimax = (
  board: TCellValue[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiPlayer: TPlayer,
  humanPlayer: TPlayer,
): number => {
  const available = getOrderedAvailableColumns(board)
  if (available.length === 0) {
    return 0
  }
  if (depth === 0) {
    return evaluateBoardHeuristic(board, aiPlayer)
  }

  if (maximizing) {
    let bestScore = -Infinity
    for (const col of available) {
      const row = getMutableDropRow(board, col)
      board[col][row] = aiPlayer

      let score: number
      if (findWinningCells(board, col, row, aiPlayer).length >= WIN_LENGTH) {
        score = WIN_SCORE + depth
      } else {
        score = minimax(board, depth - 1, alpha, beta, false, aiPlayer, humanPlayer)
      }

      board[col][row] = null

      if (score > bestScore) bestScore = score
      if (bestScore > alpha) alpha = bestScore
      if (alpha >= beta) break
    }
    return bestScore
  }

  let bestScore = Infinity
  for (const col of available) {
    const row = getMutableDropRow(board, col)
    board[col][row] = humanPlayer

    let score: number
    if (findWinningCells(board, col, row, humanPlayer).length >= WIN_LENGTH) {
      score = -WIN_SCORE - depth
    } else {
      score = minimax(board, depth - 1, alpha, beta, true, aiPlayer, humanPlayer)
    }

    board[col][row] = null

    if (score < bestScore) bestScore = score
    if (bestScore < beta) beta = bestScore
    if (alpha >= beta) break
  }
  return bestScore
}

export const getCpuMove = (
  board: TBoard,
  cpuPlayer: TPlayer,
  difficulty: TCpuDifficulty = 'medium',
  randomFn: () => number = Math.random,
): number | null => {
  const available = getAvailableColumns(board)
  if (available.length === 0) return null
  if (available.length === 1) return available[0]

  const humanPlayer = getOpponent(cpuPlayer)

  // Always check immediate win & block (probabilistically for easy)
  const winningCol = findImmediateWinningColumn(board, cpuPlayer)
  if (winningCol !== null) {
    if (difficulty !== 'easy' || randomFn() < 0.55) {
      return winningCol
    }
  }

  const blockingCol = findImmediateWinningColumn(board, humanPlayer)
  if (blockingCol !== null) {
    if (difficulty !== 'easy' || randomFn() < 0.45) {
      return blockingCol
    }
  }

  if (difficulty === 'easy') {
    const index = Math.floor(randomFn() * available.length)
    return available[index]
  }

  const depth = difficulty === 'hard' ? 5 : 3
  const workBoard = cloneMutableBoard(board)
  const orderedCols = getOrderedAvailableColumns(workBoard)

  let bestScore = -Infinity
  let bestCols: number[] = []

  for (const col of orderedCols) {
    const row = getDropRow(workBoard, col)
    if (row === -1) continue

    workBoard[col][row] = cpuPlayer
    const score = minimax(
      workBoard,
      depth - 1,
      -Infinity,
      Infinity,
      false,
      cpuPlayer,
      humanPlayer,
    )
    workBoard[col][row] = null

    if (score > bestScore) {
      bestScore = score
      bestCols = [col]
    } else if (score === bestScore) {
      bestCols.push(col)
    }
  }

  if (bestCols.length === 0) return available[0]
  if (difficulty === 'hard') return bestCols[0]

  const pickIndex = Math.floor(randomFn() * bestCols.length)
  return bestCols[pickIndex]
}
