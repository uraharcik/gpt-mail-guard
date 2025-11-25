import { AlertCircle, History } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import type { ModalTab } from '@/store/modalSlice'

interface AppTabsProps {
  activeTab: ModalTab
  activeCount: number
  historyCount: number
  onChange: (tab: ModalTab) => void
  issuesContent: React.ReactNode
  historyContent: React.ReactNode
}

export function AppTabs({
  activeTab,
  activeCount,
  historyCount,
  onChange,
  issuesContent,
  historyContent,
}: AppTabsProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={value => onChange(value as ModalTab)}
      className="flex h-full flex-col"
    >
      <TabsList className="mb-4 inline-flex h-11 w-full flex-shrink-0 rounded-lg border border-border/60 bg-muted/40 p-1.5 text-sm shadow-sm backdrop-blur-sm">
        <TabsTrigger
          value="issues"
          className="flex flex-1 items-center justify-center gap-2 rounded-md transition-all data-[state=active]:shadow-sm"
        >
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <span className="font-medium">Issues Found</span>
          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive ring-1 ring-destructive/20">
            {activeCount}
          </span>
        </TabsTrigger>
        <TabsTrigger
          value="history"
          className="flex flex-1 items-center justify-center gap-2 rounded-md transition-all data-[state=active]:shadow-sm"
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span className="font-medium">History</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground ring-1 ring-border/50">
            {historyCount}
          </span>
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="issues"
        className="flex-1 overflow-y-auto pb-2 animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
      >
        <div className="pr-2">{issuesContent}</div>
      </TabsContent>
      <TabsContent
        value="history"
        className="flex-1 overflow-y-auto pb-2 animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
      >
        <div className="pr-2">{historyContent}</div>
      </TabsContent>
    </Tabs>
  )
}

