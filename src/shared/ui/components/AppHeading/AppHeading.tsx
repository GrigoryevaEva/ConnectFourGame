import style from './style.module.css'

interface IAppHeadingProps {
  readonly text: string
  readonly size: 'L' | 'M' | 'S' | 'XS'
  readonly theme?: 'light' | 'dark'
  readonly className?: string
}

export const AppHeading = (props: IAppHeadingProps) => {
  const classes = [
    style.root,
    props.theme === 'dark' ? style.dark : '',
    style[props.size],
    props.className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return <p className={classes}>{props.text}</p>
}
