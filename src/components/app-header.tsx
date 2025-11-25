import { AlertCircle } from 'lucide-react'

interface AppHeaderProps {
  title: string
  description: string
}

export function AppHeader({ title, description }: AppHeaderProps) {
  return (
    <header>
      <div className="flex items-start gap-3">
        <div className="relative">
          <div className="bg-destructive/20 absolute inset-0 rounded-full blur-sm" />
          <div className="from-destructive/20 to-destructive/10 text-destructive ring-destructive/10 relative rounded-full bg-gradient-to-br p-3 shadow-sm ring-1">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="flex-1 space-y-1">
          <p className="text-muted-foreground text-xs font-semibold tracking-[0.2em] uppercase">
            GPT Mail Guard
          </p>
          <h1 className="text-foreground text-2xl font-bold tracking-tight">
            {title}
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {description}
          </p>
        </div>
      </div>
    </header>
  )
}
