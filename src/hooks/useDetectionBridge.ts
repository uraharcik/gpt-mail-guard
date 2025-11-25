import { useRef, useEffect } from 'react'
import { useAppDispatch } from './useAppDispatch'
import { ingestDetection } from '@/store/modalSlice'
import { MESSAGE_SOURCE } from '@/shared/constants'
import type { BridgeMessage, DetectionLogEntry } from '@/shared/types'

export function useDetectionBridge() {
  const dispatch = useAppDispatch()
  const dispatchRef = useRef(dispatch)

  dispatchRef.current = dispatch

  useEffect(() => {
    const handler = (event: MessageEvent<BridgeMessage>) => {
      if (event.data?.source !== MESSAGE_SOURCE) return

      if (event.data.type === 'DETECTION_RESULT') {
        const entry = event.data.payload as DetectionLogEntry
        dispatchRef.current(ingestDetection({ entry, now: Date.now() }))
      }
    }

    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [])
}