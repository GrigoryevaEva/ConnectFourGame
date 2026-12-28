import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useShallow } from 'zustand/shallow'

import { useGameStore } from '../../entities/game'
import { playClickSound } from '../../shared/lib/sound'
import { AppButton } from '../../shared/ui/components/AppButton'
import { AppCard } from '../../shared/ui/components/AppCard'
import { AppHeading } from '../../shared/ui/components/AppHeading'
import { AppText } from '../../shared/ui/components/AppText'
import check from '../../shared/ui/assets/icons/check.svg'

import style from './style.module.css'

export const Rules = () => {
  const rootRef = useRef<HTMLDivElement>(null)

  const { isSoundEnabled, toggleGameRulesMode } = useGameStore(
    useShallow((state) => ({
      isSoundEnabled: state.isSoundEnabled,
      toggleGameRulesMode: state.toggleGameRulesMode,
    })),
  )

  const handleClose = () => {
    if (isSoundEnabled) playClickSound()
    toggleGameRulesMode()
  }

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('[data-animate="rules-content"]', {
        y: 28,
        scale: 0.95,
        opacity: 0,
        duration: 0.45,
        ease: 'back.out(1.4)',
      })
      gsap.from('[data-animate="rules-check"]', {
        scale: 0,
        rotation: -90,
        duration: 0.4,
        delay: 0.2,
        ease: 'back.out(1.8)',
      })
    }, rootRef)

    return () => ctx.revert()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        toggleGameRulesMode()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleGameRulesMode])

  return (
    <div ref={rootRef} className={style.root}>
      <div data-animate="rules-content" className={style.content}>
        <AppCard
          className={style.card}
          content={
            <>
              <div className={style.heading}>
                <AppHeading text="RULES" size="L" />
              </div>
              <div className={style.groupText}>
                <AppHeading className={style.purpleHeading} text="OBJECTIVE" size="S" />
                <AppText
                  className={style.text}
                  text="Be the first player to connect 4 of the same colored discs in a row (either vertically, horizontally, or diagonally)."
                />
              </div>
              <div className={style.groupText}>
                <AppHeading className={style.purpleHeading} text="HOW TO PLAY" size="S" />
                <div className={style.point}>
                  <AppHeading text="1" size="XS" />
                  <AppText className={style.text} text="Red goes first in the first game." />
                </div>
                <div className={style.point}>
                  <AppHeading text="2" size="XS" />
                  <AppText
                    className={style.text}
                    text="Players must alternate turns, and only one disc can be dropped in each turn."
                  />
                </div>
                <div className={style.point}>
                  <AppHeading text="3" size="XS" />
                  <AppText
                    className={style.text}
                    text="The game ends when there is a 4-in-a-row or a stalemate."
                  />
                </div>
                <div className={style.point}>
                  <AppHeading text="4" size="XS" />
                  <AppText
                    className={style.text}
                    text="The starter of the previous game goes second on the next game."
                  />
                </div>
              </div>
            </>
          }
        />
        <div data-animate="rules-check" className={style.checkButtonWrap}>
          <AppButton
            className={style.checkButton}
            type="icon"
            icon={check}
            ariaLabel="Close rules"
            whenClick={handleClose}
          />
        </div>
      </div>
    </div>
  )
}
