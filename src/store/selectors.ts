import { createSelector } from '@reduxjs/toolkit'
import type { RootState } from '@/store'

const selectModal = (state: RootState) => state.modal

export const selectCurrentDetection = createSelector(
  selectModal,
  modal => modal.currentDetection,
)

export const selectHistory = createSelector(
  selectModal,
  modal => modal.history,
)

export const selectActiveTab = createSelector(
  selectModal,
  modal => modal.activeTab,
)

export const selectIsOpen = createSelector(
  selectModal,
  modal => modal.isOpen,
)

export const selectActiveIssues = createSelector(
  selectCurrentDetection,
  (_state: RootState, now: number) => now,
  (detection, now) =>
    detection?.emails.filter(
      issue => !issue.dismissedUntil || issue.dismissedUntil <= now,
    ) ?? [],
)

