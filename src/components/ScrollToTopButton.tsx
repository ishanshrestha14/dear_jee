import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

const SHOW_AFTER_PX = 300

/** Scrolls to the top of the page. `scroll-behavior` in tokens.css decides whether that's smooth or instant. */
export function scrollToTop() {
  window.scrollTo({ top: 0 })
}

/**
 * Fixed bottom-right, appears once the page has scrolled past roughly a
 * screen's worth. A utility, so it is quiet: paper with a hairline and a muted
 * arrow — accent is kept for the one action a screen is for.
 *
 * `raised` lifts it clear of a toast, which is centred at the same height and
 * on a 375px screen is wide enough to run underneath it.
 */
export function ScrollToTopButton({ raised = false }: { raised?: boolean }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) return null

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
      className={`fixed bottom-6 right-6 z-[61] flex h-11 w-11 items-center justify-center rounded-full bg-paper-letter text-ink-muted shadow-letter ring-1 ring-paper-edge transition-[color,transform] duration-300 ease-paper hover:text-ink-ui ${
        raised ? '-translate-y-16' : ''
      }`}
    >
      <ArrowUp size={18} strokeWidth={1.5} />
    </button>
  )
}
