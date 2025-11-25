import { useRef, useInsertionEffect } from 'react'
import { MESSAGE_SOURCE } from '@/shared/constants'

export function useIframeReadySignal() {
  const hasSignaled = useRef(false)

  useInsertionEffect(() => {
    if (!hasSignaled.current && typeof window !== 'undefined') {
      window.parent.postMessage(
        {
          source: MESSAGE_SOURCE,
          type: 'IFRAME_READY',
        },
        '*',
      )
      hasSignaled.current = true
    }
  }, [])
}
