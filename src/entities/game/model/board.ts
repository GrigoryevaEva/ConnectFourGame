import { BOARD_COLS, BOARD_ROWS, WIN_LENGTH } from './constants'
import type { TBoard, TCell, TCellValue, TDropResult, TMoveEvaluation, TPlayer } from './types'

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],  // vertical
  [1, 0],  // horizontal
  [1, 1],  // diagonal down-right
  [1, -1], // diagonal up-right
]

export const createEmptyBoard = (): TBoard =>
  Array.from({ length: BOARD_COLS }, () =>
    Array.from<TCellValue>({ length: BOARD_ROWS }).fill(null),
  )

export const getOpponent = (player: TPlayer): TPlayer =>
  player === 'one' ? 'two' : 'one'

export const isValidColumn = (colIndex: number): boolean =>
  Number.isInteger(colIndex) && colIndex >= 0 && colIndex < BOARD_COLS

export const getDropRow = (board: TBoard, colIndex: number): number => {
  if (!isValidColumn(colIndex)) return -1
  const column = board[colIndex]
  for (let row = BOARD_ROWS - 1; row >= 0; row -= 1) {
    if (column[row] === null) {
      return row
    }
  }
  return -1
}

export const canDropInColumn = (board: TBoard, colIndex: number): boolean =>
  getDropRow(board, colIndex) !== -1

export const getAvailableColumns = (board: TBoard): number[] => {
  const columns: number[] = []
  for (let col = 0; col < BOARD_COLS; col += 1) {
    if (canDropInColumn(board, col)) {
      columns.push(col)
    }
  }
  return columns
}

export const isBoardFull = (board: TBoard): boolean =>
  getAvailableColumns(board).length === 0

export const dropDisc = (
  board: TBoard,
  colIndex: number,
  player: TPlayer,
): TDropResult | null => {
  const rowIndex = getDropRow(board, colIndex)
  if (rowIndex === -1) return null

  const nextColumn = [...board[colIndex]]
  nextColumn[rowIndex] = player

  const nextBoard = board.map((col, idx) => (idx === colIndex ? nextColumn : col))
  return {
    board: nextBoard,
    rowIndex,
  }
}

export const findWinningCells = (
  board: TBoard,
  colIndex: number,
  rowIndex: number,
  player: TPlayer,
): TCell[] => {
  if (!isValidColumn(colIndex) || rowIndex < 0 || rowIndex >= BOARD_ROWS) {
    return []
  }
  if (board[colIndex][rowIndex] !== player) {
    return []
  }

  const winningMap = new Map<string, TCell>()

  for (const [dc, dr] of DIRECTIONS) {
    const line: TCell[] = [{ colIndex, cellIndex: rowIndex }]

    let c = colIndex + dc
    let r = rowIndex + dr
    while (c >= 0 && c < BOARD_COLS && r >= 0 && r < BOARD_ROWS && board[c][r] === player) {
      line.push({ colIndex: c, cellIndex: r })
      c += dc
      r += dr
    }

    c = colIndex - dc
    r = rowIndex - dr
    while (c >= 0 && c < BOARD_COLS && r >= 0 && r < BOARD_ROWS && board[c][r] === player) {
      line.push({ colIndex: c, cellIndex: r })
      c -= dc
      r -= dr
    }

    if (line.length >= WIN_LENGTH) {
      for (const cell of line) {
        winningMap.set(`${cell.colIndex}:${cell.cellIndex}`, cell)
      }
    }
  }

  return Array.from(winningMap.values())
}

export const evaluateMove = (
  board: TBoard,
  colIndex: number,
  rowIndex: number,
  player: TPlayer,
): TMoveEvaluation => {
  const winnerCells = findWinningCells(board, colIndex, rowIndex, player)
  if (winnerCells.length >= WIN_LENGTH) {
    return { status: 'won', winnerCells }
  }

  if (isBoardFull(board)) {
    return { status: 'draw', winnerCells: [] }
  }

  return { status: 'playing', winnerCells: [] }
}
