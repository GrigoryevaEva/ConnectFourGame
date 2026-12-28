import { describe, expect, it } from 'vitest'

import { getCpuMove } from './ai'
import { canDropInColumn, createEmptyBoard } from './board'
import { BOARD_COLS, BOARD_ROWS } from './constants'
import type { TBoard, TCellValue } from './types'

const parseBoard = (rows: string[]): TBoard => {
  const board: TCellValue[][] = Array.from({ length: BOARD_COLS }, () =>
    Array.from<TCellValue>({ length: BOARD_ROWS }).fill(null),
  )
  rows.forEach((rowStr, r) => {
    const chars = rowStr.replace(/\s+/g, '')
    for (let c = 0; c < BOARD_COLS; c += 1) {
      const ch = chars[c]
      board[c][r] = ch === '1' ? 'one' : ch === '2' ? 'two' : null
    }
  })
  return board
}

describe('Connect Four CPU AI', () => {
  it('returns null when the board is completely full (deadend)', () => {
    const fullBoard = parseBoard([
      '1122112',
      '2211221',
      '1122112',
      '2211221',
      '1122112',
      '2211221',
    ])
    expect(getCpuMove(fullBoard, 'two', 'easy')).toBeNull()
    expect(getCpuMove(fullBoard, 'two', 'medium')).toBeNull()
    expect(getCpuMove(fullBoard, 'two', 'hard')).toBeNull()
  })

  it('takes an immediate winning move on medium and hard', () => {
    const board = parseBoard([
      '.......',
      '.......',
      '.......',
      '...2...',
      '...2...',
      '11.2...',
    ])
    expect(getCpuMove(board, 'two', 'medium')).toBe(3)
    expect(getCpuMove(board, 'two', 'hard')).toBe(3)
  })

  it('blocks an immediate opponent winning threat on medium and hard', () => {
    const board = parseBoard([
      '.......',
      '.......',
      '.......',
      '.......',
      '..2....',
      '111....',
    ])
    expect(getCpuMove(board, 'two', 'medium')).toBe(3)
    expect(getCpuMove(board, 'two', 'hard')).toBe(3)
  })

  it('prefers the center column on an empty board for hard difficulty', () => {
    const empty = createEmptyBoard()
    expect(getCpuMove(empty, 'two', 'hard')).toBe(3)
  })

  it('never chooses a full column across all difficulties', () => {
    const board = parseBoard([
      '121212.',
      '212121.',
      '121212.',
      '212121.',
      '121212.',
      '212121.',
    ])
    expect(getCpuMove(board, 'two', 'easy')).toBe(6)
    expect(getCpuMove(board, 'two', 'medium')).toBe(6)
    expect(getCpuMove(board, 'two', 'hard')).toBe(6)
  })

  it('returns a valid playable column on easy difficulty', () => {
    const board = createEmptyBoard()
    const col = getCpuMove(board, 'two', 'easy', () => 0.5)
    expect(col).not.toBeNull()
    expect(canDropInColumn(board, col!)).toBe(true)
  })
})
