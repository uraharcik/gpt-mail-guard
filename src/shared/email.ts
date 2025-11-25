import { type DismissalMap, type EmailIssue } from '@/shared/types'
import {
  EMAIL_REGEX_PATTERNS,
  CONTROL_CHARS_REGEX,
  normalizeEmail,
} from '@/shared/email-constants'

const hasInvalidCharacters = (email: string): boolean => CONTROL_CHARS_REGEX.test(email)

const countChar = (text: string, char: string): number =>
  (text.match(new RegExp(char, 'g')) || []).length

const splitEmail = (email: string): readonly [string, string] | null => {
  const parts = email.split('@')
  return parts.length === 2 ? [parts[0], parts[1]] : null
}

const isValidStructure = (normalized: string): boolean => {
  if (!normalized.includes('@') || !normalized.includes('.')) return false
  if (countChar(normalized, '@') !== 1) return false
  if (normalized.length < 5) return false

  const emailParts = splitEmail(normalized)
  if (!emailParts) return false

  const [local, domain] = emailParts
  if (!local || !domain) return false
  if (!domain.includes('.')) return false

  const domainParts = domain.split('.')
  const tld = domainParts[domainParts.length - 1]
  return tld !== undefined && tld.length >= 1
}

const isValidEmailStrict = (email: string): boolean => {
  if (hasInvalidCharacters(email)) return false

  const normalized = normalizeEmail(email)
  return isValidStructure(normalized)
}

const collectMatches = (input: string, patterns: readonly RegExp[]): string[] =>
  patterns.flatMap((pattern) => input.match(pattern) || [])

const deduplicateEmails = (emails: string[]): string[] => {
  const seen = new Set<string>()
  return emails.filter((email) => {
    if (!isValidEmailStrict(email)) return false

    const normalized = normalizeEmail(email)
    if (seen.has(normalized)) return false

    seen.add(normalized)
    return true
  })
}

export const extractEmails = (input: string): string[] => {
  const allMatches = collectMatches(input, EMAIL_REGEX_PATTERNS)
  return allMatches.length === 0 ? [] : deduplicateEmails(allMatches)
}

export { normalizeEmail } from '@/shared/email-constants'

export const createId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const countOccurrences = (target: string, search: string): number => {
  const escaped = escapeRegExp(search)
  const regex = new RegExp(escaped, 'gi')
  return target.match(regex)?.length ?? 0
}

const createEmailIssue = (
  email: string,
  index: number,
  prompt: string,
  dismissals: DismissalMap,
): EmailIssue => {
  const normalized = normalizeEmail(email)
  return {
    id: createId(),
    email,
    normalized,
    token: `[email-${index + 1}]`,
    occurrences: countOccurrences(prompt, email),
    dismissedUntil: dismissals[normalized],
  }
}

export const buildEmailIssues = (
  emails: string[],
  prompt: string,
  dismissals: DismissalMap,
): EmailIssue[] => emails.map((email, index) => createEmailIssue(email, index, prompt, dismissals))

const isDismissed = (issue: EmailIssue, now: number): boolean =>
  issue.dismissedUntil !== undefined && issue.dismissedUntil > now

const anonymizeEmail = (text: string, issue: EmailIssue): string => {
  const escaped = escapeRegExp(issue.email)
  const regex = new RegExp(escaped, 'gi')
  return text.replace(regex, issue.token)
}

export const anonymizePrompt = (prompt: string, issues: EmailIssue[], now = Date.now()): string =>
  issues.reduce(
    (sanitized, issue) => (isDismissed(issue, now) ? sanitized : anonymizeEmail(sanitized, issue)),
    prompt,
  )

export const createPromptPreview = (prompt: string, max = 160): string =>
  prompt.length <= max ? prompt : `${prompt.slice(0, max)}…`