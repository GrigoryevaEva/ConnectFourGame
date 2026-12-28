export type TPlayer = 'one' | 'two'

/** @deprecated Use TPlayer instead */
export type TUsers = TPlayer

export type TGameMode = 'pvp' | 'cpu'

export type TCpuDifficulty = 'easy' | 'medium' | 'hard'

export type TGameStatus = 'idle' | 'playing' | 'paused' | 'won' | 'draw'

export type TCellValue = TPlayer | null

export type TBoard = ReadonlyArray<ReadonlyArray<TCellValue>>

export interface TCell {
  readonly colIndex: number
  readonly cellIndex: number
}

export interface TLastMove {
  readonly id: number
  readonly colIndex: number
  readonly rowIndex: number
  readonly player: TPlayer
}

export interface TDropResult {
  readonly board: TBoard
  readonly rowIndex: number
}

export interface TMoveEvaluation {
  readonly status: 'playing' | 'won' | 'draw'
  readonly winnerCells: TCell[]
}
