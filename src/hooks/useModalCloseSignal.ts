import { useRef, useEffect } from 'react'
import { MESSAGE_SOURCE } from '@/shared/constants'

export function useModalCloseSignal(isOpen: boolean) {
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      const payload = { source: MESSAGE_SOURCE, type: 'CLOSE_MODAL' as const }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, '*')
      }
    }
    wasOpenRef.current = isOpen
  }, [isOpen])
}

