export const STORAGE_KEYS = {
  HISTORY: 'gmg_history',
  DISMISSALS: 'gmg_dismissals',
} as const

export const DISMISS_WINDOW_MS = 1000 * 60 * 60 * 24 // 24 hours

export const MESSAGE_SOURCE = 'gpt-mail-guard'

export const HISTORY_LIMIT = 100

export const IFRAME_READY_TIMEOUT_MS = 1500
export const IFRAME_RETRY_DELAY_MS = 500
export const MESSAGE_SEND_INTERVAL_MS = 300
export const DISMISSAL_REFRESH_INTERVAL_MS = 5000
