import { useTransition, useOptimistic, useCallback } from 'react'
import { useAppDispatch } from './useAppDispatch'
import { applyEmailDismissal } from '@/store/modalSlice'
import {
  updateEmailDismissal as persistEmailDismissal,
  updateHistoryDismissal,
} from '@/shared/storage'
import { normalizeEmail } from '@/shared/email'
import { DISMISS_WINDOW_MS } from '@/shared/constants'

type DismissalState = {
  email: string
  dismissedUntil?: number
}

export function useEmailDismissal() {
  const dispatch = useAppDispatch()
  const [isPending, startTransition] = useTransition()
  const [optimisticState, setOptimisticState] = useOptimistic<
    DismissalState[],
    DismissalState
  >([], (state, newState) => {
    const filtered = state.filter(s => s.email !== newState.email)
    return [...filtered, newState]
  })

  const handleDismiss = useCallback(
    async (email: string) => {
      const normalized = normalizeEmail(email)
      const dismissedUntil = Date.now() + DISMISS_WINDOW_MS

      startTransition(async () => {
        setOptimisticState({ email: normalized, dismissedUntil })

        try {
          const { dismissedUntil: persistedUntil } =
            await persistEmailDismissal(normalized, true)
          await updateHistoryDismissal(normalized, persistedUntil)
          dispatch(
            applyEmailDismissal({
              email: normalized,
              dismissedUntil: persistedUntil ?? Date.now(),
              now: Date.now(),
            }),
          )
        } catch {
          setOptimisticState({ email: normalized, dismissedUntil: undefined })
        }
      })
    },
    [dispatch, startTransition, setOptimisticState],
  )

  const handleRestore = useCallback(
    async (email: string) => {
      const normalized = normalizeEmail(email)

      startTransition(async () => {
        setOptimisticState({ email: normalized, dismissedUntil: undefined })

        try {
          await persistEmailDismissal(normalized, false)
          await updateHistoryDismissal(normalized, undefined)
          dispatch(
            applyEmailDismissal({
              email: normalized,
              dismissedUntil: undefined,
              now: Date.now(),
            }),
          )
        } catch {
          const currentState = optimisticState.find(s => s.email === normalized)
          if (currentState) {
            setOptimisticState(currentState)
          }
        }
      })
    },
    [dispatch, startTransition, setOptimisticState, optimisticState],
  )

  return {
    handleDismiss,
    handleRestore,
    isPending,
    optimisticState,
  }
}

