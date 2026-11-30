import { motion, useMotionTemplate, useMotionValue } from 'motion/react'
import { useCallback } from 'react'

import { cn } from '@/lib/utils'

export function MagicCard({
  children,
  className,
  as: Component = 'div',
  gradientSize = 220,
  gradientColor = 'color-mix(in oklch, var(--primary) 11%, transparent)',
  gradientOpacity = 1,
  ...props
}) {
  const mouseX = useMotionValue(-gradientSize)
  const mouseY = useMotionValue(-gradientSize)

  const handlePointerMove = useCallback(
    (event) => {
      const rect = event.currentTarget.getBoundingClientRect()
      mouseX.set(event.clientX - rect.left)
      mouseY.set(event.clientY - rect.top)
    },
    [mouseX, mouseY],
  )

  const handlePointerLeave = useCallback(() => {
    mouseX.set(-gradientSize)
    mouseY.set(-gradientSize)
  }, [gradientSize, mouseX, mouseY])

  const spotlight = useMotionTemplate`radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px, ${gradientColor}, transparent 80%)`

  return (
    <Component
      className={cn(
        'group/magic relative overflow-hidden rounded-xl border border-border bg-card shadow-xs',
        className,
      )}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      {...props}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/magic:opacity-100 motion-reduce:hidden"
        style={{
          background: spotlight,
          opacity: gradientOpacity,
        }}
      />
      <div className="relative z-10">{children}</div>
    </Component>
  )
}
