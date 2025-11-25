// Shared types for page interceptor modules

export interface DismissalMap {
  [normalizedEmail: string]: number
}

// Global window extensions - declared once to avoid conflicts
declare global {
  interface Window {
    __GPT_MAIL_GUARD_DISMISSALS: DismissalMap
    __GPT_MAIL_GUARD_NOW: number
  }
}

// Required for TypeScript to treat this as a module
export {}