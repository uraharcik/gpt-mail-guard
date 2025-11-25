import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatDuration } from '@/shared/date'
import type { EmailIssue } from '@/shared/types'
import { useEmailDismissal } from '@/hooks/useEmailDismissal.ts'

interface EmailItemProps {
  issue: EmailIssue
}

export function EmailItem({ issue }: EmailItemProps) {
  const expiresIn = issue.dismissedUntil && issue.dismissedUntil - Date.now()
  const isDismissed = !!expiresIn && expiresIn > 0
  const { handleDismiss, handleRestore } = useEmailDismissal()

  return (
    <div className={`group border-border/60 from-background to-muted/20 text-foreground hover:border-border flex flex-col gap-2.5 rounded-lg border bg-gradient-to-br p-3.5 text-sm shadow-sm transition-all hover:shadow-md md:flex-row md:items-center md:justify-between ${
      isDismissed ? 'opacity-75 border-emerald-500/30 bg-emerald-500/5' : ''
    }`}>
      <div className="flex-1 space-y-1">
        <p className={`group-hover:text-foreground/90 font-semibold transition-colors ${
          isDismissed ? 'text-muted-foreground line-through' : 'text-foreground'
        }`}>
          {issue.email}
        </p>
        <p className="text-muted-foreground text-xs">
          Token:{' '}
          <span className="text-foreground/80 font-mono text-[11px] font-medium">
            [EMAIL_ADDRESS]
          </span>{' '}
          • {issue.occurrences} occurrence{issue.occurrences > 1 ? 's' : ''}
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        {isDismissed ? (
          <Badge variant="success" className="shadow-sm">
            Dismissed · {formatDuration(expiresIn)}
          </Badge>
        ) : (
          <Badge variant="secondary" className="shadow-sm">
            Active
          </Badge>
        )}
        {isDismissed ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleRestore(issue.email)}
            className="transition-all hover:scale-105"
          >
            Restore
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDismiss(issue.email)}
            className="transition-all hover:scale-105 hover:shadow-sm"
          >
            Dismiss 24h
          </Button>
        )}
      </div>
    </div>
  )
}
