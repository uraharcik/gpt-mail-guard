import {
  DISMISS_WINDOW_MS,
  HISTORY_LIMIT,
  STORAGE_KEYS,
} from '@/shared/constants'
import type {
  DetectionLogEntry,
  DismissalMap,
  StoredDetectionEntry,
} from '@/shared/types'

function getStorage(): chrome.storage.LocalStorageArea | undefined {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) {
    return undefined
  }
  return chrome.storage.local
}

const toStoredEntry = (entry: DetectionLogEntry): StoredDetectionEntry => ({
  id: entry.id,
  timestamp: entry.timestamp,
  emails: entry.emails,
})

const toDetectionEntry = (stored: StoredDetectionEntry): DetectionLogEntry => ({
  ...stored,
  originalPrompt: '',
  sanitizedPrompt: '',
  promptPreview: '',
})

export async function loadHistory(): Promise<DetectionLogEntry[]> {
  const storage = getStorage()
  if (!storage) {
    return []
  }

  return new Promise(resolve => {
    storage.get([STORAGE_KEYS.HISTORY], result => {
      const stored =
        (result[STORAGE_KEYS.HISTORY] as StoredDetectionEntry[]) ?? []
      resolve(stored.map(toDetectionEntry))
    })
  })
}

export async function saveHistory(
  history: DetectionLogEntry[],
): Promise<void> {
  const storage = getStorage()
  if (!storage) {
    return
  }

  const stored = history.slice(0, HISTORY_LIMIT).map(toStoredEntry)
  await setStorageValues({
    [STORAGE_KEYS.HISTORY]: stored,
  })
}

export async function appendHistoryEntry(
  entry: DetectionLogEntry,
): Promise<DetectionLogEntry[]> {
  const history = await loadHistory()
  const next = [entry, ...history].slice(0, HISTORY_LIMIT)
  await saveHistory(next)
  return next
}

export async function loadDismissals(): Promise<DismissalMap> {
  const storage = getStorage()
  if (!storage) {
    return {}
  }

  return new Promise(resolve => {
    storage.get([STORAGE_KEYS.DISMISSALS], result => {
      resolve((result[STORAGE_KEYS.DISMISSALS] as DismissalMap) ?? {})
    })
  })
}

export async function saveDismissals(
  dismissals: DismissalMap,
): Promise<void> {
  const storage = getStorage()
  if (!storage) {
    return
  }

  await setStorageValues({ [STORAGE_KEYS.DISMISSALS]: dismissals })
}

export function pruneDismissals(
  dismissals: DismissalMap,
  now = Date.now(),
): DismissalMap {
  const next: DismissalMap = {}
  Object.entries(dismissals).forEach(([email, expiresAt]) => {
    if (expiresAt > now) {
      next[email] = expiresAt
    }
  })
  return next
}

export async function refreshDismissals(): Promise<DismissalMap> {
  const dismissals = await loadDismissals()
  const pruned = pruneDismissals(dismissals)
  if (Object.keys(pruned).length !== Object.keys(dismissals).length) {
    await saveDismissals(pruned)
  }

  return pruned
}

export async function updateEmailDismissal(
  email: string,
  dismissed: boolean,
  expiresAt?: number,
): Promise<{ dismissals: DismissalMap; dismissedUntil?: number }> {
  const dismissals = await refreshDismissals()
  let dismissedUntil: number | undefined

  if (dismissed) {
    dismissedUntil = expiresAt ?? Date.now() + DISMISS_WINDOW_MS
    dismissals[email] = dismissedUntil
  } else {
    delete dismissals[email]
  }

  await saveDismissals(dismissals)
  return { dismissals, dismissedUntil }
}

export async function updateHistoryDismissal(
  email: string,
  dismissedUntil?: number,
): Promise<DetectionLogEntry[]> {
  const history = await loadHistory()
  const normalized = email.toLowerCase()
  const updated = history.map(entry => ({
    ...entry,
    emails: entry.emails.map(issue =>
      issue.normalized === normalized
        ? {
            ...issue,
            dismissedUntil,
          }
        : issue,
    ),
  }))

  await saveHistory(updated)
  return updated
}

function setStorageValues(
  values: Record<string, unknown>,
): Promise<void> {
  const storage = getStorage()
  if (!storage) {
    return Promise.resolve()
  }

  return new Promise(resolve => {
    storage.set(values, () => resolve())
  })
}

