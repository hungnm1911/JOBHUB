import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

const getFilter = (v) => (typeof v === 'function' ? undefined : v?.filter)

export function BlurFade({
  children,
  className,
  variant,
  duration = 0.35,
  delay = 0,
  offset = 6,
  direction = 'down',
  inView = false,
  inViewMargin = '-50px',
  blur = '6px',
  ...props
}) {
  const ref = useRef(null)
  const shouldReduceMotion = useReducedMotion()
  const [observedInView, setObservedInView] = useState(
    () => !inView || typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (!inView || observedInView || typeof IntersectionObserver === 'undefined' || !ref.current) {
      return undefined
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setObservedInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: inViewMargin },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [inView, inViewMargin, observedInView])

  if (shouldReduceMotion) {
    return (
      <div className={className} ref={ref} {...props}>
        {children}
      </div>
    )
  }

  const isInView = !inView || observedInView
  const defaultVariants = {
    hidden: {
      [direction === 'left' || direction === 'right' ? 'x' : 'y']:
        direction === 'right' || direction === 'down' ? -offset : offset,
      opacity: 0,
      filter: `blur(${blur})`,
    },
    visible: {
      [direction === 'left' || direction === 'right' ? 'x' : 'y']: 0,
      opacity: 1,
      filter: 'blur(0px)',
    },
  }
  const combinedVariants = variant ?? defaultVariants

  const hiddenFilter = getFilter(combinedVariants.hidden)
  const visibleFilter = getFilter(combinedVariants.visible)

  const shouldTransitionFilter =
    hiddenFilter != null && visibleFilter != null && hiddenFilter !== visibleFilter

  return (
    <AnimatePresence>
      <motion.div
        animate={isInView ? 'visible' : 'hidden'}
        className={className}
        exit="hidden"
        initial="hidden"
        ref={ref}
        transition={{
          delay: 0.03 + delay,
          duration,
          ease: 'easeOut',
          ...(shouldTransitionFilter ? { filter: { duration } } : {}),
        }}
        variants={combinedVariants}
        {...props}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
