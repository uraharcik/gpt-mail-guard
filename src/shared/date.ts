export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDuration(ms: number): string {
  if (ms <= 0) {
    return 'expired'
  }

  const hours = Math.floor(ms / (1000 * 60 * 60))
  if (hours >= 1) {
    return `${hours}h`
  }

  const minutes = Math.ceil(ms / (1000 * 60))
  return `${minutes}m`
}

