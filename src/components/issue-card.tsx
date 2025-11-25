import { Button } from '@/components/ui/button'
import type { EmailIssue } from '@/shared/types'
import { useEmailDismissal } from '@/hooks/useEmailDismissal.ts'

interface IssueCardProps {
  issue: EmailIssue
}

export function IssueCard({ issue }: IssueCardProps) {
  const { handleDismiss } = useEmailDismissal()
  return (
    <article className="group border-border/70 from-background to-muted/30 hover:border-border flex flex-col gap-3 rounded-xl border bg-gradient-to-br p-4 shadow-sm transition-all hover:shadow-md md:flex-row md:items-center md:justify-between">
      <div className="flex-1 space-y-1">
        <p className="text-foreground group-hover:text-foreground/90 font-semibold transition-colors">
          {issue.email}
        </p>
        <p className="text-muted-foreground text-sm">
          Replaced with
          <span className="text-foreground/80 font-mono text-xs font-medium">
            [EMAIL_ADDRESS]
          </span>
          · {issue.occurrences} occurrence{issue.occurrences > 1 ? 's' : ''}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => handleDismiss(issue.email)}
        className="transition-all hover:scale-105 hover:shadow-sm"
      >
        Dismiss for 24h
      </Button>
    </article>
  )
}
