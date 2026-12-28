import { useEffect, useRef } from 'react'
import gsap from 'gsap'

import { URGENT_TIME_THRESHOLD } from '../../../../entities/game'
import type { TGameMode, TGameStatus, TPlayer } from '../../../../entities/game'
import { AppButton } from '../../../../shared/ui/components/AppButton'
import { AppCard } from '../../../../shared/ui/components/AppCard'
import { AppHeading } from '../../../../shared/ui/components/AppHeading'
import turnBgRed from '../../../../shared/ui/assets/icons/turn-background-red.svg'
import turnBgYellow from '../../../../shared/ui/assets/icons/turn-background-yellow.svg'

import style from './style.module.css'

interface IGameStatusCardProps {
  readonly status: TGameStatus
  readonly gameMode: TGameMode
  readonly activeUser: TPlayer
  readonly winnerUser: TPlayer | null
  readonly valueMoveTimer: number
  readonly isCpuThinking: boolean
  readonly onPlayAgain: () => void
}

const getPlayerDisplayName = (player: TPlayer, gameMode: TGameMode): string => {
  if (gameMode === 'cpu') {
    return player === 'one' ? 'YOU' : 'CPU'
  }
  return player === 'one' ? 'PLAYER 1' : 'PLAYER 2'
}

const getTurnLabel = (player: TPlayer, gameMode: TGameMode): string => {
  if (gameMode === 'cpu') {
    return player === 'one' ? 'YOUR TURN' : 'CPU’S TURN'
  }
  return player === 'one' ? 'PLAYER 1’S TURN' : 'PLAYER 2’S TURN'
}

export const GameStatusCard = ({
  status,
  gameMode,
  activeUser,
  winnerUser,
  valueMoveTimer,
  isCpuThinking,
  onPlayAgain,
}: IGameStatusCardProps) => {
  const cardRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<HTMLDivElement>(null)

  // Pop-in animation on game end or turn switch
  useEffect(() => {
    if (!cardRef.current) return
    const ctx = gsap.context(() => {
      if (status === 'won' || status === 'draw') {
        gsap.fromTo(
          cardRef.current,
          { scale: 0.72, y: 24, opacity: 0 },
          { scale: 1, y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.7)' },
        )
      } else {
        gsap.fromTo(
          cardRef.current,
          { scale: 0.93, y: 6 },
          { scale: 1, y: 0, duration: 0.24, ease: 'power2.out' },
        )
      }
    }, cardRef)

    return () => ctx.revert()
  }, [status, activeUser])

  // Urgent countdown pulse
  useEffect(() => {
    if (status !== 'playing' || valueMoveTimer > URGENT_TIME_THRESHOLD || !timerRef.current) {
      return
    }
    const tween = gsap.fromTo(
      timerRef.current,
      { scale: 1.18 },
      { scale: 1, duration: 0.35, ease: 'power2.out' },
    )
    return () => {
      tween.kill()
    }
  }, [status, valueMoveTimer])

  if (status === 'won' && winnerUser) {
    const winnerLabel = getPlayerDisplayName(winnerUser, gameMode)
    const winVerb = gameMode === 'cpu' && winnerUser === 'one' ? 'WIN' : 'WINS'
    return (
      <div ref={cardRef} className={style.slot} role="status" aria-live="polite">
        <AppCard
          className={style.resultGameCard}
          content={
            <>
              <AppHeading text={winnerLabel} size="XS" />
              <AppHeading text={winVerb} size="L" />
              <AppButton text="PLAY AGAIN" type="secondary" whenClick={onPlayAgain} />
            </>
          }
        />
      </div>
    )
  }

  if (status === 'draw') {
    return (
      <div ref={cardRef} className={style.slot} role="status" aria-live="polite">
        <AppCard
          className={style.resultGameCard}
          content={
            <>
              <AppHeading text="NO MOVES LEFT" size="XS" />
              <AppHeading text="DRAW" size="L" />
              <AppButton text="PLAY AGAIN" type="secondary" whenClick={onPlayAgain} />
            </>
          }
        />
      </div>
    )
  }

  const isDarkTheme = activeUser === 'one'
  const isUrgent = valueMoveTimer <= URGENT_TIME_THRESHOLD

  return (
    <div ref={cardRef} className={style.slot}>
      <div className={style.turnCard}>
        <img
          src={activeUser === 'one' ? turnBgRed : turnBgYellow}
          alt=""
          className={style.turnBg}
        />
        <div className={style.turnInfo}>
          <AppHeading
            text={getTurnLabel(activeUser, gameMode)}
            size="XS"
            theme={isDarkTheme ? 'dark' : 'light'}
          />
          {isCpuThinking ? (
            <div className={style.thinkingWrap}>
              <AppHeading
                text="THINKING..."
                size="S"
                theme={isDarkTheme ? 'dark' : 'light'}
              />
            </div>
          ) : (
            <div ref={timerRef} className={isUrgent ? style.urgentTimer : ''}>
              <AppHeading
                text={`${valueMoveTimer}s`}
                size="L"
                theme={isDarkTheme ? 'dark' : 'light'}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
