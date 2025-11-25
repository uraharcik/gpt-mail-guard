import { formatTimestamp } from '@/shared/date'
import { EmailItem } from './email-item'
import type { DetectionLogEntry } from '@/shared/types'

interface HistoryEntryProps {
  entry: DetectionLogEntry
}

export function HistoryEntry({ entry }: HistoryEntryProps) {
  return (
    <article className="group border-border/60 from-background to-muted/20 hover:border-border rounded-xl border bg-gradient-to-br p-5 shadow-sm transition-all hover:shadow-md">
      <header className="border-border/50 mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-2">
          <span className="text-foreground text-sm font-semibold">
            {formatTimestamp(entry.timestamp)}
          </span>
        </div>
        <span className="bg-secondary text-secondary-foreground ring-border/50 rounded-full px-2.5 py-1 text-xs font-semibold ring-1">
          {entry.emails.length} email{entry.emails.length > 1 ? 's' : ''}
        </span>
      </header>

      <div className="space-y-2.5">
        {entry.emails.map((issue, index) => (
          <div
            key={issue.id}
            className="animate-in fade-in-0 slide-in-from-left-2"
            style={{ animationDelay: `${index * 30}ms` }}
          >
            <EmailItem issue={issue} />
          </div>
        ))}
      </div>
    </article>
  )
}
