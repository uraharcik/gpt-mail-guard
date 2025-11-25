// Page interceptor main entry point
// This script orchestrates all modules and initializes the interceptors

import { installFetchInterceptor } from './fetch-interceptor'
import { installXHRInterceptor } from './xhr-interceptor'
import type { DismissalMap } from './types'

// Initialize global dismissal state
window.__GPT_MAIL_GUARD_DISMISSALS = {}
window.__GPT_MAIL_GUARD_NOW = Date.now()

// Listen for dismissal updates from content script
window.addEventListener('__GPT_MAIL_GUARD_UPDATE_DISMISSALS', (event) => {
  const customEvent = event as CustomEvent<{
    dismissals?: DismissalMap
    now?: number
  }>

  if (customEvent.detail) {
    window.__GPT_MAIL_GUARD_DISMISSALS = customEvent.detail.dismissals || {}
    window.__GPT_MAIL_GUARD_NOW = customEvent.detail.now || Date.now()
  }
})

// Install interceptors
installFetchInterceptor()
installXHRInterceptor()
