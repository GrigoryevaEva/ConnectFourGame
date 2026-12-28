import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useShallow } from 'zustand/shallow'

import { useGameStore } from '../../entities/game'
import type { TCpuDifficulty } from '../../entities/game'
import { playClickSound } from '../../shared/lib/sound'
import { AppButton } from '../../shared/ui/components/AppButton'
import { AppCard } from '../../shared/ui/components/AppCard'
import logo from '../../shared/ui/assets/icons/logo.svg'
import playerVsCpu from '../../shared/ui/assets/icons/player-vs-cpu.svg'
import playerVsPlayer from '../../shared/ui/assets/icons/player-vs-player.svg'

import style from './style.module.css'

const DIFFICULTIES: ReadonlyArray<{ readonly value: TCpuDifficulty; readonly label: string }> = [
  { value: 'easy', label: 'EASY' },
  { value: 'medium', label: 'MEDIUM' },
  { value: 'hard', label: 'HARD' },
]

export const Menu = () => {
  const rootRef = useRef<HTMLDivElement>(null)

  const {
    cpuDifficulty,
    isSoundEnabled,
    startGame,
    setCpuDifficulty,
    toggleGameRulesMode,
  } = useGameStore(
    useShallow((state) => ({
      cpuDifficulty: state.cpuDifficulty,
      isSoundEnabled: state.isSoundEnabled,
      startGame: state.startGame,
      setCpuDifficulty: state.setCpuDifficulty,
      toggleGameRulesMode: state.toggleGameRulesMode,
    })),
  )

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('[data-animate="menu-card"]', {
        y: 32,
        scale: 0.94,
        opacity: 0,
        duration: 0.5,
        ease: 'back.out(1.4)',
      })
      gsap.from('[data-animate="menu-logo"]', {
        y: -16,
        scale: 0.8,
        opacity: 0,
        duration: 0.45,
        delay: 0.1,
        ease: 'back.out(1.7)',
      })
      gsap.from('[data-animate="menu-item"]', {
        y: 18,
        opacity: 0,
        duration: 0.35,
        stagger: 0.07,
        delay: 0.16,
        ease: 'power2.out',
      })
    }, rootRef)

    return () => ctx.revert()
  }, [])

  const handleStartCpu = () => {
    if (isSoundEnabled) playClickSound()
    startGame('cpu')
  }

  const handleStartPvp = () => {
    if (isSoundEnabled) playClickSound()
    startGame('pvp')
  }

  const handleOpenRules = () => {
    if (isSoundEnabled) playClickSound()
    toggleGameRulesMode()
  }

  const handleSelectDifficulty = (difficulty: TCpuDifficulty) => {
    if (isSoundEnabled) playClickSound()
    setCpuDifficulty(difficulty)
  }

  return (
    <div ref={rootRef} className={style.root}>
      <div data-animate="menu-card" className={style.cardWrap}>
        <AppCard
          className={style.menu}
          theme="dark"
          content={
            <>
              <img data-animate="menu-logo" src={logo} alt="Connect Four" />
              <div className={style.buttonsWrapper}>
                <div data-animate="menu-item" className={style.cpuGroup}>
                  <AppButton
                    className={style.buttonCpuGame}
                    type="main"
                    text="PLAY VS CPU"
                    icon={playerVsCpu}
                    isTextThemeDark
                    whenClick={handleStartCpu}
                  />
                  <div
                    className={style.difficultyRow}
                    role="group"
                    aria-label="CPU difficulty"
                  >
                    <span className={style.difficultyLabel}>CPU LEVEL:</span>
                    <div className={style.difficultyPills}>
                      {DIFFICULTIES.map(({ value, label }) => (
                        <button
                          key={value}
                          type="button"
                          className={`${style.difficultyPill} ${
                            cpuDifficulty === value ? style.difficultyPillActive : ''
                          }`}
                          aria-pressed={cpuDifficulty === value}
                          onClick={() => handleSelectDifficulty(value)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div data-animate="menu-item">
                  <AppButton
                    className={style.buttonPlayersGame}
                    type="main"
                    text="PLAY VS PLAYER"
                    icon={playerVsPlayer}
                    whenClick={handleStartPvp}
                  />
                </div>
                <div data-animate="menu-item">
                  <AppButton
                    type="main"
                    text="GAME RULES"
                    isTextLeft
                    whenClick={handleOpenRules}
                  />
                </div>
              </div>
            </>
          }
        />
      </div>
    </div>
  )
}
