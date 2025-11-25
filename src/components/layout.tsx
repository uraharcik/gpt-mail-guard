import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppDispatch } from '@/hooks/useAppDispatch'
import { closeModal } from '@/store/modalSlice'
import { MESSAGE_SOURCE } from '@/shared/constants'

export interface LayoutProps {
  children?: ReactNode
}

export function Layout({ children }: LayoutProps) {
  const dispatch = useAppDispatch()

  const handleClose = () => {
    const closePayload = {
      source: MESSAGE_SOURCE,
      type: 'CLOSE_MODAL' as const,
    }

    // Post message to the embedding page (content script listens for this).
    // The content script will handle unmounting the iframe overlay.
    if (
      typeof window !== 'undefined' &&
      window.parent &&
      window.parent !== window
    ) {
      window.parent.postMessage(closePayload, '*')
    }

    // Update Redux state to close the modal
    dispatch(closeModal())
  }

  return (
    <div className="relative flex w-full min-w-[360px] flex-col items-center justify-center overflow-hidden">
      <Button
        type="button"
        aria-label="Close extension"
        title="Close"
        variant="ghost"
        size="icon"
        onClick={handleClose}
        className="text-foreground/80 hover:text-foreground absolute top-4 right-4 z-10"
      >
        <X className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Close extension</span>
      </Button>
      {children}
    </div>
  )
}
