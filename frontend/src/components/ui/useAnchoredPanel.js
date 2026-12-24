import { useLayoutEffect, useState } from 'react'

const VIEWPORT_PADDING = 8
const DEFAULT_GAP = 6
const FLIP_THRESHOLD = 160
const MIN_PANEL_HEIGHT = 120

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

// Fixed coordinates stay inside the viewport and flip above the trigger when
// the space below cannot show a usable menu.
export function computeAnchoredPanelBox({
  anchorRect,
  panelWidth,
  viewportWidth,
  viewportHeight,
  align = 'start',
  gap = DEFAULT_GAP,
  padding = VIEWPORT_PADDING,
  preferredMaxHeight = 320,
  panelHeight = preferredMaxHeight,
}) {
  const maxWidth = Math.max(0, viewportWidth - padding * 2)
  const width = Math.min(Math.max(panelWidth, 0), maxWidth)
  const unclampedLeft = align === 'end' ? anchorRect.right - width : anchorRect.left
  const left = clamp(unclampedLeft, padding, Math.max(padding, viewportWidth - padding - width))

  const spaceBelow = viewportHeight - anchorRect.bottom - gap - padding
  const spaceAbove = anchorRect.top - gap - padding
  const needed = Math.min(panelHeight || preferredMaxHeight, preferredMaxHeight)
  const openUp = spaceBelow < Math.min(needed, FLIP_THRESHOLD) && spaceAbove > spaceBelow
  const available = Math.max(openUp ? spaceAbove : spaceBelow, MIN_PANEL_HEIGHT)
  const maxHeight = Math.min(preferredMaxHeight, available)

  if (openUp) {
    return {
      position: 'fixed',
      left,
      width,
      top: 'auto',
      bottom: viewportHeight - anchorRect.top + gap,
      maxHeight,
      placement: 'top',
    }
  }

  return {
    position: 'fixed',
    left,
    width,
    top: anchorRect.bottom + gap,
    bottom: 'auto',
    maxHeight,
    placement: 'bottom',
  }
}

function useAnchoredPanel({
  open,
  anchorRef,
  align = 'start',
  width,
  minWidth = 0,
  resolveWidth,
  preferredMaxHeight = 320,
  gap = DEFAULT_GAP,
}) {
  const [box, setBox] = useState(null)

  useLayoutEffect(() => {
    if (!open) {
      return undefined
    }

    const update = () => {
      const anchor = anchorRef.current
      if (!anchor) {
        return
      }

      const anchorRect = anchor.getBoundingClientRect()
      const panelWidth = resolveWidth
        ? resolveWidth(anchorRect)
        : (width ?? Math.max(anchorRect.width, minWidth))
      setBox(
        computeAnchoredPanelBox({
          anchorRect,
          panelWidth,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          align,
          gap,
          preferredMaxHeight,
        }),
      )
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [align, anchorRef, gap, minWidth, open, preferredMaxHeight, resolveWidth, width])

  return box
}

export default useAnchoredPanel
