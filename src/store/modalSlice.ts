import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { DetectionLogEntry, DismissalMap } from '@/shared/types'

export type ModalTab = 'issues' | 'history'

export interface ModalState {
  currentDetection: DetectionLogEntry | null
  history: DetectionLogEntry[]
  dismissals: DismissalMap
  activeTab: ModalTab
  isOpen: boolean
}

const initialState: ModalState = {
  currentDetection: null,
  history: [],
  dismissals: {},
  activeTab: 'issues',
  isOpen: false,
}

const modalSlice = createSlice({
  name: 'modal',
  initialState,
  reducers: {
    hydrateHistory(state, action: PayloadAction<DetectionLogEntry[]>) {
      state.history = action.payload
    },
    hydrateDismissals(state, action: PayloadAction<DismissalMap>) {
      state.dismissals = action.payload
    },
    ingestDetection(
      state,
      action: PayloadAction<{ entry: DetectionLogEntry; now: number }>,
    ) {
      const { entry, now } = action.payload

      state.currentDetection = entry
      state.activeTab = 'issues'

      state.isOpen = entry.emails.some(
        (issue) => !issue.dismissedUntil || issue.dismissedUntil <= now,
      )

      const exists = state.history.find((item) => item.id === entry.id)
      if (!exists) {
        state.history = [entry, ...state.history]
      } else {
        state.history = state.history.map((item) =>
          item.id === entry.id ? entry : item,
        )
      }
    },
    setActiveTab(state, action: PayloadAction<ModalTab>) {
      state.activeTab = action.payload
    },
    closeModal(state) {
      state.isOpen = false
    },
    applyEmailDismissal(
      state,
      action: PayloadAction<{
        email: string
        dismissedUntil?: number
        now: number
      }>,
    ) {
      state.dismissals[action.payload.email] =
        action.payload.dismissedUntil ?? 0
      if (!action.payload.dismissedUntil) {
        delete state.dismissals[action.payload.email]
      }

      state.history = state.history.map((entry) => ({
        ...entry,
        emails: entry.emails.map((issue) =>
          issue.normalized === action.payload.email.toLowerCase()
            ? {
                ...issue,
                dismissedUntil: action.payload.dismissedUntil,
              }
            : issue,
        ),
      }))

      if (state.currentDetection) {
        state.currentDetection = {
          ...state.currentDetection,
          emails: state.currentDetection.emails.map((issue) =>
            issue.normalized === action.payload.email.toLowerCase()
              ? {
                  ...issue,
                  dismissedUntil: action.payload.dismissedUntil,
                }
              : issue,
          ),
        }
      }

      const hasActiveIssues =
        state.currentDetection?.emails.some(
          (issue) =>
            !issue.dismissedUntil || issue.dismissedUntil <= action.payload.now,
        ) ?? false
      if (!hasActiveIssues) {
        state.isOpen = false
      }
    },
  },
})

export const {
  hydrateHistory,
  hydrateDismissals,
  ingestDetection,
  setActiveTab,
  closeModal,
  applyEmailDismissal,
} = modalSlice.actions

export default modalSlice.reducer
