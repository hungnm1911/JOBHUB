import { motion, useReducedMotion } from 'motion/react'

import { cn } from '@/lib/utils'

export function BorderBeam({
  className,
  size = 64,
  delay = 0,
  duration = 7,
  colorFrom = 'var(--primary)',
  colorTo = 'oklch(0.68 0.17 220)',
  borderWidth = 1.5,
  reverse = false,
}) {
  const shouldReduceMotion = useReducedMotion()
  if (shouldReduceMotion) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)] [mask-composite:intersect] [mask-clip:padding-box,border-box]"
      style={{ borderWidth: `${borderWidth}px` }}
    >
      <motion.div
        animate={{
          offsetDistance: reverse ? ['100%', '0%'] : ['0%', '100%'],
        }}
        className={cn('absolute aspect-square bg-linear-to-l to-transparent', className)}
        initial={{ offsetDistance: '0%' }}
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
          '--tw-gradient-from': colorFrom,
          '--tw-gradient-via': colorTo,
          backgroundImage: `linear-gradient(to left, ${colorFrom}, ${colorTo}, transparent)`,
        }}
        transition={{
          repeat: Infinity,
          ease: 'linear',
          duration,
          delay: -delay,
        }}
      />
    </div>
  )
}
