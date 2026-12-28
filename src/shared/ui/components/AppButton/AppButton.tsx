import { AppHeading } from '../AppHeading'

import style from './style.module.css'

interface IAppButtonProps {
  readonly type: 'main' | 'secondary' | 'icon'
  readonly text?: string
  readonly isTextLeft?: boolean
  readonly icon?: string
  readonly className?: string
  readonly isTextThemeDark?: boolean
  readonly ariaLabel?: string
  readonly disabled?: boolean
  readonly whenClick: () => void
}

export const AppButton = (props: IAppButtonProps) => {
  const themeText = props.isTextThemeDark ? 'dark' : 'light'
  const text = props.text ?? ''

  switch (props.type) {
    case 'main': {
      const classes = [
        style.main,
        props.className ?? '',
        props.isTextLeft || props.icon ? style.textLeft : '',
      ]
        .filter(Boolean)
        .join(' ')

      return (
        <button
          type="button"
          className={classes}
          onClick={props.whenClick}
          disabled={props.disabled}
          aria-label={props.ariaLabel}
        >
          <AppHeading text={text} size="M" theme={themeText} />
          {props.icon && <img src={props.icon} alt="" />}
        </button>
      )
    }
    case 'secondary': {
      const classes = [style.secondary, props.className ?? '']
        .filter(Boolean)
        .join(' ')

      return (
        <button
          type="button"
          className={classes}
          onClick={props.whenClick}
          disabled={props.disabled}
          aria-label={props.ariaLabel}
        >
          <AppHeading text={text} size="XS" theme="dark" />
        </button>
      )
    }
    case 'icon': {
      const classes = [style.icon, props.className ?? '']
        .filter(Boolean)
        .join(' ')

      return (
        <button
          type="button"
          className={classes}
          onClick={props.whenClick}
          disabled={props.disabled}
          aria-label={props.ariaLabel}
        >
          {props.icon && <img src={props.icon} alt="" />}
        </button>
      )
    }
  }
}
