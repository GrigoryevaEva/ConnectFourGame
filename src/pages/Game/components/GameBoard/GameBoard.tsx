import { useEffect, useRef } from 'react'
import gsap from 'gsap'

import { canDropInColumn, getDropRow } from '../../../../entities/game'
import type { TBoard, TCell, TLastMove, TPlayer } from '../../../../entities/game'
import boardLayerBlackLarge from '../../../../shared/ui/assets/icons/board-layer-black-large.svg'
import boardLayerBlackSmall from '../../../../shared/ui/assets/icons/board-layer-black-small.svg'
import boardLayerWhiteLarge from '../../../../shared/ui/assets/icons/board-layer-white-large.svg'
import boardLayerWhiteSmall from '../../../../shared/ui/assets/icons/board-layer-white-small.svg'
import cellPinkLarge from '../../../../shared/ui/assets/icons/counter-red-large.svg'
import cellPinkSmall from '../../../../shared/ui/assets/icons/counter-red-small.svg'
import cellYellowLarge from '../../../../shared/ui/assets/icons/counter-yellow-large.svg'
import cellYellowSmall from '../../../../shared/ui/assets/icons/counter-yellow-small.svg'
import markerPink from '../../../../shared/ui/assets/icons/marker-pink.svg'
import markerYellow from '../../../../shared/ui/assets/icons/marker-yellow.svg'

import style from './style.module.css'

interface IGameBoardProps {
  readonly board: TBoard
  readonly activeUser: TPlayer
  readonly isInteractive: boolean
  readonly isWin: boolean
  readonly isDeadend: boolean
  readonly isDesktop: boolean
  readonly hoveredColIndex: number | null
  readonly lastMove: TLastMove | null
  readonly winnerCells: TCell[]
  readonly onHoverColumn: (colIndex: number | null) => void
  readonly onSelectColumn: (colIndex: number) => void
}

export const GameBoard = ({
  board,
  activeUser,
  isInteractive,
  isWin,
  isDeadend,
  isDesktop,
  hoveredColIndex,
  lastMove,
  winnerCells,
  onHoverColumn,
  onSelectColumn,
}: IGameBoardProps) => {
  const boardRef = useRef<HTMLDivElement>(null)
  const markerTrackRef = useRef<HTMLDivElement>(null)
  const markerFloatRef = useRef<HTMLImageElement>(null)
  const colRefs = useRef<Array<HTMLDivElement | null>>([])

  const isCellWin = (colIndex: number, rowIndex: number) =>
    winnerCells.some((cell) => cell.colIndex === colIndex && cell.cellIndex === rowIndex)

  const canShowMarker =
    isDesktop &&
    isInteractive &&
    hoveredColIndex !== null &&
    canDropInColumn(board, hoveredColIndex)

  // Continuous subtle float on hover marker
  useEffect(() => {
    if (!markerFloatRef.current || !isDesktop) return
    const ctx = gsap.context(() => {
      gsap.to(markerFloatRef.current, {
        y: -6,
        duration: 0.65,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      })
    }, boardRef)

    return () => ctx.revert()
  }, [isDesktop])

  // Smooth GSAP horizontal glide for hover marker
  useEffect(() => {
    const markerEl = markerTrackRef.current
    if (!markerEl || !isDesktop) return

    if (!canShowMarker || hoveredColIndex === null) {
      gsap.to(markerEl, {
        opacity: 0,
        scale: 0.85,
        duration: 0.16,
        ease: 'power2.out',
        overwrite: 'auto',
      })
      return
    }

    const colEl = colRefs.current[hoveredColIndex]
    if (!colEl) return

    const targetX = colEl.offsetLeft + colEl.offsetWidth / 2
    gsap.to(markerEl, {
      x: targetX,
      opacity: 1,
      scale: 1,
      duration: 0.22,
      ease: 'power3.out',
      overwrite: 'auto',
    })
  }, [canShowMarker, hoveredColIndex, isDesktop])

  // GSAP physics-based gravity drop for the newly placed disc
  useEffect(() => {
    if (!lastMove || !boardRef.current) return

    const selector = `[data-disc="${lastMove.colIndex}-${lastMove.rowIndex}"]`
    const discEl = boardRef.current.querySelector(selector)
    if (!discEl) return

    const stepPx = isDesktop ? 88 : 47
    const dropDistance = (lastMove.rowIndex + 1.35) * stepPx
    const duration = 0.34 + lastMove.rowIndex * 0.05

    const tween = gsap.fromTo(
      discEl,
      { y: -dropDistance, opacity: 0.9 },
      {
        y: 0,
        opacity: 1,
        duration,
        ease: 'bounce.out',
        clearProps: 'transform,opacity',
      },
    )

    return () => {
      // Snap to resting position if a subsequent move interrupts before bounce finishes
      tween.progress(1).kill()
    }
  }, [lastMove, isDesktop])

  // GSAP staggered win marker pop-in + pulse
  useEffect(() => {
    if (!isWin || !boardRef.current || winnerCells.length === 0) return

    const ctx = gsap.context(() => {
      const markers = boardRef.current?.querySelectorAll('[data-win-marker="true"]')
      if (!markers || markers.length === 0) return

      const tl = gsap.timeline({ delay: 0.28 })
      tl.fromTo(
        markers,
        { scale: 0, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.42,
          stagger: 0.08,
          ease: 'back.out(2.2)',
        },
      ).to(markers, {
        scale: 1.16,
        duration: 0.65,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      })
    }, boardRef)

    return () => ctx.revert()
  }, [isWin, winnerCells])

  // GSAP subtle board shake on deadend / draw
  useEffect(() => {
    if (!isDeadend || !boardRef.current) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        boardRef.current,
        { x: 0 },
        {
          keyframes: [
            { x: -8, duration: 0.07 },
            { x: 8, duration: 0.07 },
            { x: -6, duration: 0.07 },
            { x: 6, duration: 0.07 },
            { x: -3, duration: 0.06 },
            { x: 0, duration: 0.06 },
          ],
          delay: 0.2,
          ease: 'power2.inOut',
        },
      )
    }, boardRef)

    return () => ctx.revert()
  }, [isDeadend])

  const previewRow =
    isInteractive && hoveredColIndex !== null ? getDropRow(board, hoveredColIndex) : -1

  return (
    <div ref={boardRef} className={style.boardArea}>
      <img
        className={style.blackBoard}
        src={isDesktop ? boardLayerBlackLarge : boardLayerBlackSmall}
        alt=""
      />
      <img
        className={style.whiteBoard}
        src={isDesktop ? boardLayerWhiteLarge : boardLayerWhiteSmall}
        alt=""
      />

      <div className={style.boardWrapper} role="grid" aria-label="Connect Four board">
        {isDesktop && (
          <div ref={markerTrackRef} className={style.floatingMarker} aria-hidden="true">
            <img
              ref={markerFloatRef}
              src={activeUser === 'one' ? markerPink : markerYellow}
              alt=""
            />
          </div>
        )}

        {board.map((col, colIndex) => {
          const isFull = !canDropInColumn(board, colIndex)
          const playable = isInteractive && !isFull
          const isHovered = hoveredColIndex === colIndex && playable

          return (
            <div
              key={colIndex}
              ref={(el) => {
                colRefs.current[colIndex] = el
              }}
              role="button"
              tabIndex={playable ? 0 : -1}
              aria-label={`Column ${colIndex + 1}${isFull ? ' (full)' : ''}`}
              aria-disabled={!playable}
              className={`${style.col} ${
                playable ? style.colPlayable : style.colDisabled
              } ${isHovered ? style.colHovered : ''}`}
              onClick={() => playable && onSelectColumn(colIndex)}
              onMouseEnter={() => isInteractive && onHoverColumn(colIndex)}
              onMouseLeave={() => onHoverColumn(null)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && playable) {
                  e.preventDefault()
                  onSelectColumn(colIndex)
                }
              }}
            >
              {col.map((cell, rowIndex) => {
                const isGhostPreview =
                  !cell && isHovered && previewRow === rowIndex

                return (
                  <div key={rowIndex} className={style.cell}>
                    {cell && (
                      <img
                        data-disc={`${colIndex}-${rowIndex}`}
                        className={style.cellImg}
                        alt={cell === 'one' ? 'Red disc' : 'Yellow disc'}
                        src={
                          cell === 'one'
                            ? isDesktop
                              ? cellPinkLarge
                              : cellPinkSmall
                            : isDesktop
                              ? cellYellowLarge
                              : cellYellowSmall
                        }
                      />
                    )}
                    {isGhostPreview && (
                      <img
                        className={style.ghostDisc}
                        alt=""
                        aria-hidden="true"
                        src={
                          activeUser === 'one'
                            ? isDesktop
                              ? cellPinkLarge
                              : cellPinkSmall
                            : isDesktop
                              ? cellYellowLarge
                              : cellYellowSmall
                        }
                      />
                    )}
                    {isCellWin(colIndex, rowIndex) && (
                      <div
                        data-win-marker="true"
                        className={style.winMarker}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
