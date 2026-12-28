import { describe, expect, it } from 'vitest'

import {
  canDropInColumn,
  createEmptyBoard,
  dropDisc,
  evaluateMove,
  findWinningCells,
  getAvailableColumns,
  getDropRow,
  isBoardFull,
} from './board'
import { BOARD_COLS, BOARD_ROWS } from './constants'
import type { TBoard, TCellValue } from './types'

/**
 * Helper to build a board from 6 row strings (top row 0 to bottom row 5),
 * where '1' = player one, '2' = player two, '.' = empty.
 */
const parseBoard = (rows: string[]): TBoard => {
  expect(rows).toHaveLength(BOARD_ROWS)
  const board: TCellValue[][] = Array.from({ length: BOARD_COLS }, () =>
    Array.from<TCellValue>({ length: BOARD_ROWS }).fill(null),
  )
  rows.forEach((rowStr, r) => {
    const chars = rowStr.replace(/\s+/g, '')
    expect(chars).toHaveLength(BOARD_COLS)
    for (let c = 0; c < BOARD_COLS; c += 1) {
      const ch = chars[c]
      board[c][r] = ch === '1' ? 'one' : ch === '2' ? 'two' : null
    }
  })
  return board
}

describe('board engine', () => {
  it('creates an empty 7x6 board', () => {
    const board = createEmptyBoard()
    expect(board).toHaveLength(BOARD_COLS)
    board.forEach((col) => {
      expect(col).toHaveLength(BOARD_ROWS)
      expect(col.every((cell) => cell === null)).toBe(true)
    })
    expect(isBoardFull(board)).toBe(false)
    expect(getAvailableColumns(board)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('drops discs from bottom to top immutably and rejects full or invalid columns', () => {
    const initial = createEmptyBoard()
    let current = initial

    for (let i = 0; i < BOARD_ROWS; i += 1) {
      const expectedRow = BOARD_ROWS - 1 - i
      expect(getDropRow(current, 2)).toBe(expectedRow)
      expect(canDropInColumn(current, 2)).toBe(true)

      const res = dropDisc(current, 2, i % 2 === 0 ? 'one' : 'two')
      expect(res).not.toBeNull()
      expect(res!.rowIndex).toBe(expectedRow)
      current = res!.board
    }

    // Original board must remain untouched (immutability)
    expect(initial[2][BOARD_ROWS - 1]).toBeNull()

    // Column 2 is now full
    expect(canDropInColumn(current, 2)).toBe(false)
    expect(getDropRow(current, 2)).toBe(-1)
    expect(dropDisc(current, 2, 'one')).toBeNull()

    // Out-of-bounds columns are rejected
    expect(dropDisc(current, -1, 'one')).toBeNull()
    expect(dropDisc(current, BOARD_COLS, 'one')).toBeNull()
  })

  it('detects vertical 4-in-a-row win', () => {
    const board = parseBoard([
      '.......',
      '.......',
      '...1...',
      '...1...',
      '...1...',
      '...1...',
    ])
    const win = findWinningCells(board, 3, 2, 'one')
    expect(win).toHaveLength(4)
    expect(evaluateMove(board, 3, 2, 'one').status).toBe('won')
  })

  it('detects horizontal 4-in-a-row and 5-in-a-row wins', () => {
    const board = parseBoard([
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
      '.11111.',
    ])
    const win = findWinningCells(board, 3, 5, 'one')
    expect(win).toHaveLength(5)
    expect(evaluateMove(board, 3, 5, 'one').status).toBe('won')
  })

  it('detects positive-slope (down-right) diagonal win', () => {
    const board = parseBoard([
      '.......',
      '.......',
      '.2.....',
      '..2....',
      '...2...',
      '....2..',
    ])
    const win = findWinningCells(board, 1, 2, 'two')
    expect(win).toHaveLength(4)
    expect(evaluateMove(board, 1, 2, 'two').status).toBe('won')
  })

  it('detects negative-slope (up-right) diagonal win', () => {
    const board = parseBoard([
      '.......',
      '.......',
      '....1..',
      '...1...',
      '..1....',
      '.1.....',
    ])
    const win = findWinningCells(board, 4, 2, 'one')
    expect(win).toHaveLength(4)
    expect(evaluateMove(board, 4, 2, 'one').status).toBe('won')
  })

  it('detects draw (deadend) immediately when the 42nd disc fills the board with no winner', () => {
    // Valid draw pattern: no 4-in-a-row anywhere, only (col 6, row 0) is empty
    const almostFull = parseBoard([
      '112211.',
      '2211221',
      '1122112',
      '2211221',
      '1122112',
      '2211221',
    ])
    expect(isBoardFull(almostFull)).toBe(false)
    expect(getAvailableColumns(almostFull)).toEqual([6])

    const finalDrop = dropDisc(almostFull, 6, 'two')
    expect(finalDrop).not.toBeNull()
    expect(finalDrop!.rowIndex).toBe(0)
    expect(isBoardFull(finalDrop!.board)).toBe(true)

    const evaluation = evaluateMove(finalDrop!.board, 6, 0, 'two')
    expect(evaluation.status).toBe('draw')
    expect(evaluation.winnerCells).toEqual([])
  })

  it('returns win (not draw) when the 42nd disc completes a 4-in-a-row', () => {
    const almostFullWinning = parseBoard([
      '112111.',
      '2212221',
      '1121112',
      '2212221',
      '1121112',
      '2212221',
    ])
    const finalDrop = dropDisc(almostFullWinning, 6, 'one')
    expect(finalDrop).not.toBeNull()
    expect(isBoardFull(finalDrop!.board)).toBe(true)

    const evaluation = evaluateMove(finalDrop!.board, 6, 0, 'one')
    expect(evaluation.status).toBe('won')
    expect(evaluation.winnerCells).toHaveLength(4)
  })
})
