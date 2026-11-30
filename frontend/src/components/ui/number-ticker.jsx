import { useEffect, useRef, useState } from 'react'
import { useMotionValue, useReducedMotion, useSpring } from 'motion/react'

import { cn } from '@/lib/utils'

export function NumberTicker({
  value,
  startValue = 0,
  direction = 'up',
  delay = 0,
  className,
  decimalPlaces = 0,
  ...props
}) {
  const ref = useRef(null)
  const shouldReduceMotion = useReducedMotion()
  const [isInView, setIsInView] = useState(() => typeof IntersectionObserver === 'undefined')
  const motionValue = useMotionValue(direction === 'down' ? value : startValue)
  const springValue = useSpring(motionValue, {
    damping: 60,
    stiffness: 100,
  })

  useEffect(() => {
    if (isInView || typeof IntersectionObserver === 'undefined' || !ref.current) {
      return undefined
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px' },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [isInView])

  useEffect(() => {
    if (shouldReduceMotion || typeof IntersectionObserver === 'undefined') {
      return undefined
    }
    let timer = null
    if (isInView) {
      timer = setTimeout(() => {
        motionValue.set(direction === 'down' ? startValue : value)
      }, delay * 1000)
    }
    return () => {
      if (timer !== null) {
        clearTimeout(timer)
      }
    }
  }, [motionValue, isInView, delay, value, direction, startValue, shouldReduceMotion])

  useEffect(
    () =>
      springValue.on('change', (latest) => {
        if (ref.current) {
          ref.current.textContent = Intl.NumberFormat('vi-VN', {
            minimumFractionDigits: decimalPlaces,
            maximumFractionDigits: decimalPlaces,
          }).format(Number(latest.toFixed(decimalPlaces)))
        }
      }),
    [springValue, decimalPlaces],
  )

  const formattedTarget = Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(Number(value ?? 0).toFixed(decimalPlaces)))

  if (shouldReduceMotion || typeof IntersectionObserver === 'undefined') {
    return (
      <span
        className={cn('inline-block tracking-wider text-foreground tabular-nums', className)}
        ref={ref}
        {...props}
      >
        {formattedTarget}
      </span>
    )
  }

  return (
    <span
      className={cn('inline-block tracking-wider text-foreground tabular-nums', className)}
      ref={ref}
      {...props}
    >
      {value === 0 ? '0' : startValue}
    </span>
  )
}
