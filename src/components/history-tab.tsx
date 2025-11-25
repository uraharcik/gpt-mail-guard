import { History } from 'lucide-react'
import { HistoryEntry } from './history-entry'
import { useAppSelector } from '@/hooks/useAppSelector'
import { selectHistory } from '@/store/selectors'

export function HistoryTab() {
  const history = useAppSelector(selectHistory)

  if (history.length === 0) {
    return (
      <div className="border-border/70 bg-muted/20 flex flex-col items-center justify-center rounded-xl border border-dashed p-12 text-center">
        <div className="bg-muted mb-4 rounded-full p-4">
          <History className="text-muted-foreground h-6 w-6" />
        </div>
        <p className="text-muted-foreground text-sm font-medium">
          No detections logged yet
        </p>
        <p className="text-muted-foreground/70 mt-1 text-xs">
          Detection history will appear here
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-2">
      {history.map((entry, index) => (
        <div
          key={entry.id}
          className="animate-in fade-in-0 slide-in-from-bottom-2"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <HistoryEntry entry={entry} />
        </div>
      ))}
    </div>
  )
}