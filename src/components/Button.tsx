import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { buttonStyles } from './styles'

type Variant = keyof typeof buttonStyles

interface BaseProps {
  variant: Variant
  children: ReactNode
  className?: string
}

type AsButton = BaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & { to?: undefined }

type AsLink = BaseProps & { to: string; 'aria-label'?: string }

/**
 * The app's one button. Renders a router Link when given `to`, so a
 * navigation that looks like an action is still a real link.
 *
 * Deliberately motion-free (the press is CSS) so PublicLetter and NotFound
 * can use it without pulling framer-motion onto a cold shared link.
 */
export function Button(props: AsButton | AsLink) {
  const classes = `${buttonStyles[props.variant]} ${props.className ?? ''}`

  if (props.to !== undefined) {
    return (
      <Link to={props.to} aria-label={props['aria-label']} className={classes}>
        {props.children}
      </Link>
    )
  }

  const { variant: _variant, className: _className, children, type = 'button', ...rest } = props
  return (
    <button type={type} {...rest} className={classes}>
      {children}
    </button>
  )
}
