import type { ReactNode } from 'react'

/**
 * An error a person has to read. Full ink rather than accent — accent text on
 * paper is 2.88:1 — with the accent as a rule down its left edge, so it still
 * reads as "something went wrong" before a word of it is read.
 */
export function ErrorNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={`border-l-2 border-accent pl-3 font-ui text-sm text-ink-ui ${className}`}>
      {children}
    </p>
  )
}
