import { useMemo, useCallback } from 'react'
import { Card } from '@/components/ui/card'
import { AppHeader } from './app-header'
import { AppTabs } from './app-tabs'
import { IssuesTab } from './issues-tab'
import { HistoryTab } from './history-tab'
import { useAppDispatch } from '@/hooks/useAppDispatch'
import { useAppSelector } from '@/hooks/useAppSelector'
import { useHydration } from '@/hooks/useHydration'
import { useDetectionBridge } from '@/hooks/useDetectionBridge'
import { useIframeReadySignal } from '@/hooks/useIframeReadySignal'
import { useModalCloseSignal } from '@/hooks/useModalCloseSignal'
import { setActiveTab } from '@/store/modalSlice'
import {
  selectActiveIssues,
  selectActiveTab,
  selectHistory,
  selectIsOpen,
} from '@/store/selectors'
import type { ModalTab } from '@/store/modalSlice'
import '@/styles/style.css'

export function App() {
  const dispatch = useAppDispatch()
  const now = useMemo(() => Date.now(), [])
  const activeTab = useAppSelector(selectActiveTab)
  const isOpen = useAppSelector(selectIsOpen)
  const activeIssues = useAppSelector((state) => selectActiveIssues(state, now))
  const history = useAppSelector(selectHistory)

  const hasActiveIssues = useMemo(
    () => activeIssues.length > 0,
    [activeIssues.length],
  )

  useHydration()
  useDetectionBridge()
  useIframeReadySignal()
  useModalCloseSignal(isOpen)

  const handleTabChange = useCallback(
    (tab: string) => {
      dispatch(setActiveTab(tab as ModalTab))
    },
    [dispatch],
  )

  const title = useMemo(
    () => (hasActiveIssues ? 'Sensitive emails detected' : 'Alerts & History'),
    [hasActiveIssues],
  )

  const description = useMemo(
    () =>
      'We intercepted your prompt and anonymised emails that were not dismissed.',
    [],
  )

  return (
    <Card className="border-border/60 bg-card flex h-full w-full max-w-xl flex-col rounded-2xl border shadow-xl backdrop-blur-sm">
      <div className="flex-shrink-0 p-6 pb-4">
        <AppHeader title={title} description={description} />
      </div>

      <div className="flex h-full flex-1 flex-col overflow-hidden px-6">
        <AppTabs
          activeTab={activeTab}
          activeCount={activeIssues.length}
          historyCount={history.length}
          onChange={handleTabChange}
          issuesContent={<IssuesTab />}
          historyContent={<HistoryTab />}
        />
      </div>

      {!hasActiveIssues && (
        <div className="flex-shrink-0 px-6 pb-6">
          <div className="border-border/50 bg-muted/30 text-muted-foreground rounded-lg border p-4 text-xs shadow-sm">
            <p className="font-medium">
              All flagged emails are currently dismissed.
            </p>
            <p className="mt-1">
              You can restore alerts for any email from the History tab.
            </p>
          </div>
        </div>
      )}
    </Card>
  )
}
