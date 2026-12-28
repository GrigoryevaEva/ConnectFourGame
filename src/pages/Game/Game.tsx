import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useShallow } from 'zustand/shallow'

import { BOARD_COLS, useGameStore } from '../../entities/game'
import { MOBILE_SIZE } from '../../shared/constants'
import { useWindowSize } from '../../shared/composables/useWindowSize'
import {
  playClickSound,
  playDrawSound,
  playDropSound,
  playWinSound,
} from '../../shared/lib/sound'
import cpuIcon from '../../shared/ui/assets/icons/cpu.svg'
import playerOneIcon from '../../shared/ui/assets/icons/player-one.svg'
import playerTwoIcon from '../../shared/ui/assets/icons/player-two.svg'
import youIcon from '../../shared/ui/assets/icons/you.svg'

import { GameBoard } from './components/GameBoard'
import { GameHeader } from './components/GameHeader'
import { GameStatusCard } from './components/GameStatusCard'
import { PauseModal } from './components/PauseModal'
import { PlayerScoreCard } from './components/PlayerScoreCard'
import style from './style.module.css'

export const Game = () => {
  const rootRef = useRef<HTMLDivElement>(null)
  const [hoveredColIndex, setHoveredColIndex] = useState<number | null>(null)
  const [isPauseOpen, setIsPauseOpen] = useState(false)

  const {
    board,
    gameMode,
    cpuDifficulty,
    status,
    activeUser,
    isWin,
    isDeadend,
    isCpuThinking,
    winnerUser,
    winnerCells,
    lastMove,
    valueMoveTimer,
    countWinsOneUser,
    countWinsTwoUser,
    isSoundEnabled,
    handleMove,
    playAgain,
    restartGame,
    stopGame,
    pauseGame,
    continueGame,
    toggleSound,
  } = useGameStore(
    useShallow((state) => ({
      board: state.board,
      gameMode: state.gameMode,
      cpuDifficulty: state.cpuDifficulty,
      status: state.status,
      activeUser: state.activeUser,
      isWin: state.isWin,
      isDeadend: state.isDeadend,
      isCpuThinking: state.isCpuThinking,
      winnerUser: state.winnerUser,
      winnerCells: state.winnerCells,
      lastMove: state.lastMove,
      valueMoveTimer: state.valueMoveTimer,
      countWinsOneUser: state.countWinsOneUser,
      countWinsTwoUser: state.countWinsTwoUser,
      isSoundEnabled: state.isSoundEnabled,
      handleMove: state.move,
      playAgain: state.playAgain,
      restartGame: state.restartGame,
      stopGame: state.stopGame,
      pauseGame: state.pauseGame,
      continueGame: state.continueGame,
      toggleSound: state.toggleSound,
    })),
  )

  const { width } = useWindowSize()
  const isDesktop = width > MOBILE_SIZE

  const isHumanTurn =
    status === 'playing' &&
    !isPauseOpen &&
    !(gameMode === 'cpu' && activeUser === 'two')

  // GSAP entrance animation when Game screen mounts
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('[data-animate="game-stage"]', {
        y: 26,
        opacity: 0,
        duration: 0.5,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
    }, rootRef)

    return () => ctx.revert()
  }, [])

  // Play drop sound on each new move
  const lastSoundMoveId = useRef<number | null>(null)
  useEffect(() => {
    if (!lastMove || lastMove.id === lastSoundMoveId.current) return
    lastSoundMoveId.current = lastMove.id
    if (isSoundEnabled) {
      playDropSound(lastMove.rowIndex)
    }
  }, [lastMove, isSoundEnabled])

  // Play win / draw sound on round end
  const prevStatusRef = useRef(status)
  useEffect(() => {
    if (prevStatusRef.current !== status && isSoundEnabled) {
      if (status === 'won') playWinSound()
      else if (status === 'draw') playDrawSound()
    }
    prevStatusRef.current = status
  }, [status, isSoundEnabled])

  const handlePauseGame = useCallback(() => {
    if (isSoundEnabled) playClickSound()
    setIsPauseOpen(true)
    pauseGame()
  }, [isSoundEnabled, pauseGame])

  const handleContinueGame = useCallback(() => {
    if (isSoundEnabled) playClickSound()
    setIsPauseOpen(false)
    continueGame()
  }, [isSoundEnabled, continueGame])

  const handleRestartGame = useCallback(() => {
    if (isSoundEnabled) playClickSound()
    setIsPauseOpen(false)
    setHoveredColIndex(null)
    restartGame()
  }, [isSoundEnabled, restartGame])

  const handlePlayAgain = useCallback(() => {
    if (isSoundEnabled) playClickSound()
    setHoveredColIndex(null)
    playAgain()
  }, [isSoundEnabled, playAgain])

  const handleQuitGame = useCallback(() => {
    if (isSoundEnabled) playClickSound()
    setIsPauseOpen(false)
    stopGame()
  }, [isSoundEnabled, stopGame])

  // Keyboard navigation: ArrowLeft/Right, 1-7, Enter/Space, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPauseOpen) {
          handleContinueGame()
        } else {
          handlePauseGame()
        }
        return
      }

      if (!isHumanTurn) return

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setHoveredColIndex((prev) =>
          prev === null ? 3 : (prev - 1 + BOARD_COLS) % BOARD_COLS,
        )
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setHoveredColIndex((prev) =>
          prev === null ? 3 : (prev + 1) % BOARD_COLS,
        )
      } else if (e.key >= '1' && e.key <= '7') {
        const col = Number(e.key) - 1
        setHoveredColIndex(col)
        handleMove(col)
      } else if ((e.key === 'Enter' || e.key === ' ') && hoveredColIndex !== null) {
        const activeTag = document.activeElement?.tagName.toLowerCase()
        if (activeTag !== 'button') {
          e.preventDefault()
          handleMove(hoveredColIndex)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isPauseOpen, isHumanTurn, hoveredColIndex, handleMove, handleContinueGame, handlePauseGame])

  const footerClass = [
    style.footer,
    winnerUser === 'one' ? style.footerWinOne : '',
    winnerUser === 'two' ? style.footerWinTwo : '',
    isDeadend ? style.footerDraw : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={rootRef} className={style.root}>
      <GameHeader
        gameMode={gameMode}
        cpuDifficulty={cpuDifficulty}
        isSoundEnabled={isSoundEnabled}
        onPause={handlePauseGame}
        onRestart={handleRestartGame}
        onToggleSound={toggleSound}
      />

      <div data-animate="game-stage" className={style.boardStage}>
        <GameBoard
          board={board}
          activeUser={activeUser}
          isInteractive={isHumanTurn}
          isWin={isWin}
          isDeadend={isDeadend}
          isDesktop={isDesktop}
          hoveredColIndex={isHumanTurn ? hoveredColIndex : null}
          lastMove={lastMove}
          winnerCells={winnerCells}
          onHoverColumn={setHoveredColIndex}
          onSelectColumn={handleMove}
        />

        <PlayerScoreCard
          label={gameMode === 'cpu' ? 'YOU' : 'PLAYER 1'}
          score={countWinsOneUser}
          icon={gameMode === 'cpu' ? youIcon : playerOneIcon}
          side="left"
          isActive={status === 'playing' && activeUser === 'one'}
          isDesktop={isDesktop}
        />

        <PlayerScoreCard
          label={gameMode === 'cpu' ? 'CPU' : 'PLAYER 2'}
          score={countWinsTwoUser}
          icon={gameMode === 'cpu' ? cpuIcon : playerTwoIcon}
          side="right"
          isActive={status === 'playing' && activeUser === 'two'}
          isDesktop={isDesktop}
        />

        <GameStatusCard
          status={status}
          gameMode={gameMode}
          activeUser={activeUser}
          winnerUser={winnerUser}
          valueMoveTimer={valueMoveTimer}
          isCpuThinking={isCpuThinking}
          onPlayAgain={handlePlayAgain}
        />
      </div>

      <div className={footerClass} />

      {isPauseOpen && (
        <PauseModal
          whenClose={handleContinueGame}
          whenRestartGame={handleRestartGame}
          whenQuitGame={handleQuitGame}
        />
      )}
    </div>
  )
}
