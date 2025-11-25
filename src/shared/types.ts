export interface EmailIssue {
  id: string
  email: string
  normalized: string
  token: string
  occurrences: number
  dismissedUntil?: number
}

// Minimal storage - only what we need to persist
export interface StoredDetectionEntry {
  id: string
  timestamp: number
  emails: EmailIssue[]
}

// Full detection entry with computed fields for UI
export interface DetectionLogEntry extends StoredDetectionEntry {
  originalPrompt: string
  sanitizedPrompt: string
  promptPreview: string
}

export type DismissalMap = Record<string, number>

export interface StoredState {
  history: StoredDetectionEntry[]
  dismissals: DismissalMap
}

export interface DetectionMessage {
  type: 'DETECTION_RESULT'
  payload: DetectionLogEntry
}

export interface HydrateMessage {
  type: 'HYDRATE_STATE'
}

export type BridgeMessage = (DetectionMessage | HydrateMessage) & {
  source?: string
}