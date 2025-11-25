import { useRef } from 'react'
import { useAppDispatch } from './useAppDispatch'
import {
  hydrateDismissals,
  hydrateHistory,
} from '@/store/modalSlice'
import {
  loadHistory,
  refreshDismissals,
} from '@/shared/storage'

// Track if hydration has started to avoid multiple calls
let hydrationStarted = false

export function useHydration() {
  const dispatch = useAppDispatch()
  const hasHydratedRef = useRef(false)

  // Use a ref-based pattern to run hydration once
  if (!hasHydratedRef.current && !hydrationStarted) {
    hydrationStarted = true
    hasHydratedRef.current = true
    
    // Start hydration asynchronously without suspending
    Promise.all([loadHistory(), refreshDismissals()]).then(
      ([historyData, dismissals]) => {
        dispatch(hydrateHistory(historyData))
        dispatch(hydrateDismissals(dismissals))
      },
    )
  }
}

