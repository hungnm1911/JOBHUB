import React from 'react'

import { cn } from '@/lib/utils'

export const ShimmerButton = React.forwardRef(
  (
    {
      as: Component = 'button',
      shimmerColor = '#ffffff',
      shimmerSize = '0.05em',
      shimmerDuration = '3s',
      borderRadius = '0.75rem',
      background = 'var(--primary)',
      className,
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <Component
        className={cn(
          'group relative z-0 inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden [border-radius:var(--radius)] border border-white/15 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-primary-foreground shadow-xs [background:var(--bg)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
          'transform-gpu transition-transform duration-200 ease-out active:translate-y-px motion-reduce:transition-none',
          className,
        )}
        ref={ref}
        style={{
          '--spread': '90deg',
          '--shimmer-color': shimmerColor,
          '--radius': borderRadius,
          '--speed': shimmerDuration,
          '--cut': shimmerSize,
          '--bg': background,
        }}
        {...props}
      >
        <span
          aria-hidden="true"
          className="-z-30 blur-[2px] @container-[size] pointer-events-none absolute inset-0 overflow-visible motion-reduce:hidden"
        >
          <span className="animate-shimmer-slide absolute inset-0 [aspect-ratio:1] h-[100cqh] [border-radius:0] [mask:none]">
            <span className="animate-spin-around absolute -inset-full w-auto [translate:0_0] rotate-0 [background:conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))]" />
          </span>
        </span>
        {children}

        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 size-full [border-radius:var(--radius)] shadow-[inset_0_-8px_10px_#ffffff1f]',
            'transform-gpu transition-all duration-300 ease-in-out',
            'group-hover:shadow-[inset_0_-6px_10px_#ffffff3f]',
            'group-active:shadow-[inset_0_-10px_10px_#ffffff3f]',
          )}
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-(--cut) -z-20 [border-radius:var(--radius)] [background:var(--bg)]"
        />
      </Component>
    )
  },
)

ShimmerButton.displayName = 'ShimmerButton'
