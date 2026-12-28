import { AppButton } from '../../../../shared/ui/components/AppButton'
import logo from '../../../../shared/ui/assets/icons/logo.svg'
import type { TCpuDifficulty, TGameMode } from '../../../../entities/game'

import style from './style.module.css'

interface IGameHeaderProps {
  readonly gameMode: TGameMode
  readonly cpuDifficulty: TCpuDifficulty
  readonly isSoundEnabled: boolean
  readonly onPause: () => void
  readonly onRestart: () => void
  readonly onToggleSound: () => void
}

export const GameHeader = ({
  gameMode,
  cpuDifficulty,
  isSoundEnabled,
  onPause,
  onRestart,
  onToggleSound,
}: IGameHeaderProps) => {
  return (
    <header className={style.header}>
      <AppButton
        className={style.headerButton}
        text="MENU"
        type="secondary"
        whenClick={onPause}
      />

      <div className={style.centerGroup}>
        <img src={logo} alt="Connect Four" className={style.logo} />
        {gameMode === 'cpu' && (
          <span className={style.modeBadge} aria-label={`CPU difficulty ${cpuDifficulty}`}>
            VS CPU · {cpuDifficulty.toUpperCase()}
          </span>
        )}
      </div>

      <div className={style.rightActions}>
        <button
          type="button"
          className={style.soundButton}
          onClick={onToggleSound}
          aria-label={isSoundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={isSoundEnabled ? 'Mute sound' : 'Unmute sound'}
        >
          {isSoundEnabled ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M11 5L6 9H2v6h4l5 4V5z"
                fill="currentColor"
              />
              <path
                d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M11 5L6 9H2v6h4l5 4V5z"
                fill="currentColor"
              />
              <path
                d="M22 9l-6 6M16 9l6 6"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
        <AppButton
          className={style.headerButton}
          text="RESTART"
          type="secondary"
          whenClick={onRestart}
        />
      </div>
    </header>
  )
}
