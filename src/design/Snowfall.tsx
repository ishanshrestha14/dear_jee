import { motion } from 'framer-motion'

/**
 * A sparse seasonal snowfall of six-armed flakes in glacier blue
 * (--color-snow, a token reserved for this component). White flakes would
 * vanish on the cream ground, and the palette forbids white anyway.
 *
 * The layer sits above everything, modals and toasts included (z-[70], over
 * the scroll button's 61), and is pointer-events-none, so it never takes a
 * click or a tap.
 *
 * Reduced motion needs no guard here. Every animated property is positional
 * (x, y, rotate), and under <MotionConfig reducedMotion="user"> framer-motion
 * replaces a positional transition with an instant one, repeat included. Each
 * flake jumps to its last keyframe, below the viewport, and the snow simply
 * isn't there.
 */

const FLAKE_COUNT = 28
const COLOUR = 'var(--color-snow)'

/** Deterministic, so render stays pure and the flakes don't reshuffle. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const FLAKES = (() => {
  const rand = seeded(1225)
  return Array.from({ length: FLAKE_COUNT }, (_, i) => {
    return {
      id: i,
      left: rand() * 100,
      size: 10 + rand() * 12,
      opacity: 0.5 + rand() * 0.35,
      fall: 14 + rand() * 12,
      sway: 10 + rand() * 24,
      spin: (rand() < 0.5 ? -1 : 1) * (90 + rand() * 180),
      delay: rand() * 16,
    }
  })
})()

/** One arm, pointing up from the centre, with a pair of small branches. */
const ARM = 'M12 12V2 M12 5.5 9.5 3.5 M12 5.5 14.5 3.5 M12 8.5 10 7 M12 8.5 14 7'

function Flake() {
  return (
    <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
      <g stroke="currentColor" strokeWidth={1.4} strokeLinecap="round">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path key={deg} d={ARM} transform={`rotate(${deg} 12 12)`} />
        ))}
      </g>
    </svg>
  )
}

export function Snowfall() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {FLAKES.map((f) => (
        <motion.span
          key={f.id}
          className="absolute top-0 block"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            color: COLOUR,
            opacity: f.opacity,
            filter: `drop-shadow(0 0 3px ${COLOUR})`,
          }}
          initial={{ y: '-5vh', x: 0, rotate: 0 }}
          animate={{ y: ['-5vh', '105vh'], x: [0, f.sway, 0], rotate: [0, f.spin] }}
          transition={{
            y: { duration: f.fall, delay: f.delay, ease: 'linear', repeat: Infinity },
            x: { duration: f.fall / 2, delay: f.delay, ease: 'easeInOut', repeat: Infinity },
            rotate: { duration: f.fall, delay: f.delay, ease: 'linear', repeat: Infinity },
          }}
        >
          <Flake />
        </motion.span>
      ))}
    </div>
  )
}
