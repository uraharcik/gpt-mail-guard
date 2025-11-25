import { useMemo } from 'react'
import { Radio } from 'lucide-react'
import { IssueCard } from './issue-card'
import { useAppSelector } from '@/hooks/useAppSelector'
import { selectActiveIssues, selectCurrentDetection } from '@/store/selectors'

export function IssuesTab() {
  const now = useMemo(() => Date.now(), [])
  const detection = useAppSelector(selectCurrentDetection)
  const issues = useAppSelector(state => selectActiveIssues(state, now))

  if (!detection) {
    return (
      <div className="border-border/70 bg-muted/20 flex flex-col items-center justify-center rounded-xl border border-dashed p-12 text-center">
        <div className="bg-muted mb-4 rounded-full p-4">
          <Radio className="text-muted-foreground h-6 w-6 animate-pulse" />
        </div>
        <p className="text-muted-foreground text-sm font-medium">
          Listening for prompts…
        </p>
        <p className="text-muted-foreground/70 mt-1 text-xs">
          Waiting for email detections
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        {issues.length === 0 ? (
          <div className="border-border/70 bg-muted/20 rounded-xl border border-dashed p-6 text-center">
            <p className="text-muted-foreground text-sm font-medium">
              No active issues
            </p>
            <p className="text-muted-foreground/70 mt-1 text-xs">
              Previously dismissed emails stay suppressed for 24 hours.
            </p>
          </div>
        ) : (
          issues.map((issue, index) => (
            <div
              key={issue.id}
              className="animate-in fade-in-0 slide-in-from-left-2"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <IssueCard issue={issue} />
            </div>
          ))
        )}
      </section>
    </div>
  )
}