import { useEffect, useRef } from 'react'
import gsap from 'gsap'

import { AppCard } from '../../../../shared/ui/components/AppCard'
import { AppHeading } from '../../../../shared/ui/components/AppHeading'

import style from './style.module.css'

interface IPlayerScoreCardProps {
  readonly label: string
  readonly score: number
  readonly icon: string
  readonly side: 'left' | 'right'
  readonly isActive: boolean
  readonly isDesktop: boolean
}

export const PlayerScoreCard = ({
  label,
  score,
  icon,
  side,
  isActive,
  isDesktop,
}: IPlayerScoreCardProps) => {
  const cardWrapRef = useRef<HTMLDivElement>(null)
  const scoreRef = useRef<HTMLDivElement>(null)
  const prevScoreRef = useRef(score)

  useEffect(() => {
    if (!cardWrapRef.current) return
    const ctx = gsap.context(() => {
      gsap.to(cardWrapRef.current, {
        scale: isActive ? 1.04 : 1,
        duration: 0.25,
        ease: 'power2.out',
      })
    }, cardWrapRef)

    return () => ctx.revert()
  }, [isActive])

  useEffect(() => {
    if (score > prevScoreRef.current && scoreRef.current) {
      gsap.fromTo(
        scoreRef.current,
        { scale: 1.45 },
        { scale: 1, duration: 0.45, ease: 'back.out(2)' },
      )
    }
    prevScoreRef.current = score
  }, [score])

  const sideClass = side === 'left' ? style.playerCardOne : style.playerCardTwo

  return (
    <div className={`${style.cardWrap} ${sideClass}`}>
      <div ref={cardWrapRef}>
        <AppCard
          className={style.playerCard}
          content={
            <>
              <img className={style.playerImg} src={icon} alt="" />
              <AppHeading className={style.label} text={label} size={isDesktop ? 'S' : 'XS'} />
              <div ref={scoreRef}>
                <AppHeading text={`${score}`} size={isDesktop ? 'L' : 'M'} />
              </div>
            </>
          }
        />
      </div>
    </div>
  )
}
