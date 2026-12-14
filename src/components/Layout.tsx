import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Snowfall } from '../design/Snowfall'
import { isSnowSeason } from '../lib/season'

interface LayoutProps {
  children: ReactNode
}

/**
 * Header, content and footer share one column: wide enough for the inbox's
 * two-up grid on desktop, the screen less 16px of desk each side on a phone.
 * Single sheets (a letter, compose, settings) centre at 600px inside it.
 */
const COLUMN = 'mx-auto w-full max-w-3xl px-4 sm:px-6'

// NavLink sets aria-current="page" itself; the current page is marked by full
// ink, nothing more — no pill, no underline bar.
const navLink = ({ isActive }: { isActive: boolean }) =>
  `-mx-2 inline-flex min-h-11 items-center px-2 font-ui text-sm transition-colors duration-150 ease-paper hover:text-ink-ui ${
    isActive ? 'text-ink-ui' : 'text-ink-muted'
  }`

/** App shell: warm ground, a quiet header, and a centred content column. */
export function Layout({ children }: LayoutProps) {
  const { userId } = useAuth()
  // Everyone signed in may write. With no bond the letter is HELD rather than
  // sent, which the composer and the repository both handle; refusing here
  // would make the app's central act conditional on having a partner.
  const canWrite = userId !== null
  // Settings holds name editing, bond status and "End this bond" as well as
  // sign out, all of which work on both the mock and Supabase paths — so the
  // link itself only needs a signed-in user. (Sign out alone is a no-op on
  // the mock path; Settings.tsx gates just that button on isSupabaseConfigured.)
  const canOpenSettings = userId !== null

  return (
    <div className="min-h-screen bg-paper-app">
      {/* December only. Above everything, modals included; never interactive. */}
      {isSnowSeason(new Date()) && <Snowfall />}
      <header className={`${COLUMN} flex items-center justify-between pt-8 pb-6`}>
        <Link
          to="/"
          className="font-hand text-3xl text-ink-ui transition-colors duration-150 ease-paper hover:text-accent"
        >
          Dear Jee
        </Link>
        {(canWrite || canOpenSettings) && (
          <nav className="flex items-center gap-6">
            {canWrite && (
              <NavLink to="/compose" className={navLink}>
                Write a letter
              </NavLink>
            )}
            {canOpenSettings && (
              <NavLink to="/settings" className={navLink}>
                You
              </NavLink>
            )}
          </nav>
        )}
      </header>
      <main className={`${COLUMN} pb-24`}>{children}</main>
      <footer className={`${COLUMN} pb-10 text-center`}>
        <p className="font-ui text-xs text-ink-muted">
          Made with{' '}
          <span role="img" aria-label="love">
            ❤️
          </span>{' '}
          by Pin3appl3ishan
        </p>
      </footer>
    </div>
  )
}
