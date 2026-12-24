import { useEffect } from 'react'

function useDismissableLayer(containerRef, open, onDismiss, panelRef) {
  useEffect(() => {
    if (!open) {
      return undefined
    }

    const dismissOnOutsidePointer = (event) => {
      const insideTrigger = containerRef.current?.contains(event.target)
      const insidePanel = panelRef?.current?.contains(event.target)
      if (!insideTrigger && !insidePanel) {
        onDismiss()
      }
    }
    const dismissOnEscape = (event) => {
      if (event.key === 'Escape') {
        onDismiss()
      }
    }

    document.addEventListener('pointerdown', dismissOnOutsidePointer)
    document.addEventListener('keydown', dismissOnEscape)

    return () => {
      document.removeEventListener('pointerdown', dismissOnOutsidePointer)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [containerRef, open, onDismiss, panelRef])
}

export default useDismissableLayer
