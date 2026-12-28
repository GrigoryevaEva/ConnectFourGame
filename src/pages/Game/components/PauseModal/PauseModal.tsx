import { useEffect, useRef } from 'react'
import gsap from 'gsap'

import { AppButton } from '../../../../shared/ui/components/AppButton'
import { AppCard } from '../../../../shared/ui/components/AppCard'
import { AppHeading } from '../../../../shared/ui/components/AppHeading'

import style from './style.module.css'

interface IPauseModalProps {
  readonly whenClose: () => void
  readonly whenRestartGame: () => void
  readonly whenQuitGame: () => void
}

export const PauseModal = (props: IPauseModalProps) => {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (rootRef.current) {
        gsap.from(rootRef.current, {
          opacity: 0,
          duration: 0.22,
          ease: 'power2.out',
        })
      }
      gsap.from('[data-animate="pause-modal"]', {
        scale: 0.85,
        y: 20,
        opacity: 0,
        duration: 0.35,
        ease: 'back.out(1.6)',
      })
    }, rootRef)

    return () => ctx.revert()
  }, [])

  return (
    <div
      ref={rootRef}
      data-animate="pause-backdrop"
      className={style.root}
      role="dialog"
      aria-modal="true"
      aria-label="Pause menu"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          props.whenClose()
        }
      }}
    >
      <div data-animate="pause-modal" className={style.modalWrap}>
        <AppCard
          className={style.modal}
          theme="dark"
          content={
            <>
              <AppHeading text="PAUSE" size="L" theme="dark" />
              <div className={style.buttonWrapper}>
                <AppButton type="main" text="CONTINUE GAME" whenClick={props.whenClose} />
                <AppButton type="main" text="RESTART" whenClick={props.whenRestartGame} />
                <AppButton
                  className={style.quitGameButton}
                  type="main"
                  text="QUIT GAME"
                  whenClick={props.whenQuitGame}
                  isTextThemeDark
                />
              </div>
            </>
          }
        />
      </div>
    </div>
  )
}
